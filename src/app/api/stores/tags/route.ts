import { NextResponse } from "next/server";
import { z } from "zod";
import { generateJson } from "@/lib/ai/gemini";
import { fillStoreTagsPrompt } from "@/lib/prompts/store-tags";
import {
  ATMOSPHERE_TAGS,
  CAUTION_TAGS,
  EXPERIENCE_TAGS,
  keepEvidenced,
  sanitizeTagResults,
} from "@/lib/meshi/store-tags";
import { reverseGeocode } from "@/lib/geo/prefecture";
import { localSpecialty } from "@/lib/meshi/local-food";
import { isMockStores } from "@/lib/meshi/dev-mode";
import type { StoreTags } from "@/types/store";

/**
 * お店のひとことタグを作る(画面が、カードを出したあとに裏で呼ぶ。@/hooks/useStoreTags)。
 * 1. 送られてきたお店(最大10軒。材料はお店を探したときに一緒に取った口コミなど)を AI(Gemini)に渡し、
 *    名物・売り/体験/雰囲気・席/注意 を選んでもらう(選べる値は一覧で決めてあり、ほかの値は捨てる)
 * 2. 今いる都道府県の名物と照合できた店は、その名物を名物・売りにする(AI より優先)
 * AI が5秒で答えなかった・失敗したときは failed: true を返す(画面は「現金のみ」だけ出す。エラーは出さない)。
 * 「現金のみ」は画面がお店のデータ(Store.cashOnly)から出すので、ここでは扱わない。
 */

/** AI を待つ長さ(仕様: 5秒) */
const TAG_TIMEOUT_MS = 5_000;
/** 名物の照合のために今いる都道府県を調べる時間の上限(遅ければ照合しない) */
const GEOCODE_TIMEOUT_MS = 2_000;
/** 1回で受け付けるお店の数(画面は10軒ずつ送る) */
const MAX_STORES = 10;

const BODY = z.object({
  lat: z.number().optional(),
  lng: z.number().optional(),
  stores: z
    .array(
      z.object({
        placeId: z.string().max(300),
        name: z.string().max(200),
        tagInput: z.object({
          primaryType: z.string().nullable(),
          editorialSummary: z.string().max(2000).nullable(),
          reviewSummary: z.string().max(3000).nullable(),
          reviews: z.array(z.string().max(1000)).max(5),
          servesBeer: z.boolean().nullable(),
          servesWine: z.boolean().nullable(),
          servesDessert: z.boolean().nullable(),
          menuForChildren: z.boolean().nullable(),
          goodForGroups: z.boolean().nullable(),
          reservable: z.boolean().nullable(),
        }),
      }),
    )
    .min(1)
    .max(MAX_STORES),
});

/** Gemini に渡す返事の形。体験・雰囲気・注意は一覧の値しか出せないようにする */
const ITEM_PROPERTIES = {
  place_id: { type: "STRING" },
  specialty: { type: "STRING", nullable: true },
  experience: { type: "ARRAY", items: { type: "STRING", enum: [...EXPERIENCE_TAGS] } },
  atmosphere: { type: "ARRAY", items: { type: "STRING", enum: [...ATMOSPHERE_TAGS] } },
  caution: { type: "ARRAY", items: { type: "STRING", enum: [...CAUTION_TAGS] } },
};
const ITEM_KEYS = Object.keys(ITEM_PROPERTIES);
const GEMINI_SCHEMA = {
  type: "OBJECT",
  properties: {
    results: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: ITEM_PROPERTIES,
        required: ITEM_KEYS,
        propertyOrdering: ITEM_KEYS,
      },
    },
  },
  required: ["results"],
};

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`${label} timed out`)), ms)),
  ]);
}

export async function POST(request: Request) {
  let body: z.infer<typeof BODY>;
  try {
    const parsed = BODY.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "invalid request body" }, { status: 400 });
    }
    body = parsed.data;
  } catch {
    return NextResponse.json({ error: "invalid request body" }, { status: 400 });
  }
  const { stores } = body;

  if (isMockStores()) {
    // 開発用: お金をかけずに画面を作るための、それらしいタグ
    const samples: StoreTags[] = [
      { specialty: "厚切りとんかつ", experience: [], atmosphere: ["座敷"], caution: ["行列あり"] },
      { specialty: null, experience: ["回転レーン"], atmosphere: [], caution: [] },
      { specialty: "自家製パン", experience: [], atmosphere: ["古民家", "静か"], caution: [] },
    ];
    const tags = Object.fromEntries(stores.map((s, i) => [s.placeId, samples[i % samples.length]]));
    return NextResponse.json({ tags });
  }

  const startedAt = Date.now();
  const seconds = () => ((Date.now() - startedAt) / 1000).toFixed(1);
  // id は長いので、AI には短い番号で渡す
  const candidates = stores.map((s, i) => ({
    place_id: `s${i}`,
    name: s.name,
    ...s.tagInput,
  }));
  const where =
    typeof body.lat === "number" && typeof body.lng === "number"
      ? withTimeout(reverseGeocode(body.lat, body.lng), GEOCODE_TIMEOUT_MS, "geocode").catch(
          () => null,
        )
      : Promise.resolve(null);

  try {
    const [json, locality] = await Promise.all([
      withTimeout(
        generateJson({
          label: "store-tags",
          system:
            "あなたは飲食店のデータから、その店ならではの特徴を短いタグにする役です。指示どおりの JSON だけを返します。",
          contents: [
            { role: "user", parts: [{ text: fillStoreTagsPrompt(JSON.stringify(candidates)) }] },
          ],
          schema: GEMINI_SCHEMA,
          maxOutputTokens: 3000,
          timeoutMs: TAG_TIMEOUT_MS,
        }),
        TAG_TIMEOUT_MS,
        "store-tags",
      ),
      where,
    ]);
    const results = sanitizeTagResults(json);
    if (!results) throw new Error("unexpected store-tags reply");

    const tags: Record<string, StoreTags> = {};
    stores.forEach((s, i) => {
      const answer = results.get(`s${i}`);
      if (!answer) return;
      // 説明か口コミ2件以上で確かめられないタグは捨てる(AI がルールを守らないことがあるため)
      const ai = keepEvidenced(answer, s.tagInput);
      // 地元の名物と照合できたら、名物・売りはそちら(AI より優先)
      const local = locality
        ? localSpecialty(locality.prefecture, {
            name: s.name,
            editorialSummary: s.tagInput.editorialSummary,
            reviewSummary: s.tagInput.reviewSummary,
            reviews: s.tagInput.reviews,
          })
        : null;
      tags[s.placeId] = local ? { ...ai, specialty: local } : ai;
    });
    console.info(
      `[api/stores/tags] OK ${seconds()}s: ${stores.length} stores, ${Object.keys(tags).length} tagged` +
        (locality ? ` (${locality.prefecture})` : " (prefecture unknown)"),
    );
    return NextResponse.json({ tags });
  } catch (err) {
    console.error(`[api/stores/tags] FAILED ${seconds()}s, ${stores.length} stores`, err);
    return NextResponse.json({ tags: {}, failed: true });
  }
}
