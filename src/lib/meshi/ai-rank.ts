import { z } from "zod";
import { generateJson } from "@/lib/ai/gemini";
import type { ExtraPlaceField, RawPlace } from "@/lib/google/places";
import type { Store } from "@/types/store";

/**
 * AI 判定ボタン(デート・飲みなど)の共通部分。候補店のデータを AI(Gemini)に渡して点数をつけてもらい、
 * 点数の高い順に並べる。タグごとに違うところ(探す種類・プロンプトなど)は RankTagConfig で渡す
 * (タグごとの設定は @/lib/meshi/rank-tags)。サーバー側だけで使う。
 */

/** AI の返事を待つ長さ(全体)。過ぎたら通常の並びで出す(strict のタグは店を出さない)。 */
const RANK_TIMEOUT_MS = 15_000;
/**
 * 1つのモデルを待つ長さ。返事がなければ次のモデルへ。速いモデル(約3秒)から聞くので、
 * 1つ目が詰まっても15秒の中で2つ目まで試せる。
 */
const MODEL_TIMEOUT_MS = 8_000;
/** AI に渡す候補の数と、1店あたりの口コミの数・長さ(15秒に収めるため)。 */
const MAX_CANDIDATES = 25;
const REVIEWS_PER_PLACE = 3;
const REVIEW_CHARS = 200;

const DAY_NAMES = ["日", "月", "火", "水", "木", "金", "土"];

/** AI に渡すデータを作るときに使える、検索で集めたもの。 */
export interface RankContext {
  now: number;
  /** 近くのバー(needsBars のタグだけ。2軒目の候補を数える) */
  bars: { id: string; lat: number; lng: number }[];
}

/** AI に渡す候補店の探し方(タグごとの設定と、家族・こどもの判定で共通)。 */
export interface RankSearchConfig {
  /** ログに出す名前 */
  id: string;
  /** 候補にする店の「主な種類」(最大50) */
  primaryTypes: string[];
  /**
   * ジャンルごとに分けて探す(グループごとに人気順で1回ずつ)。Google は1回の検索で20件までしか
   * 返さないので、まとめて探すとラーメン屋などで枠が埋まる。グループごとに分ければ、
   * グループごとに20件の枠ができる。ないときは primaryTypes 全部で、人気順と近い順の2回探す。
   * AI に渡す候補(最大25)は、グループから順番に1軒ずつ取って、ジャンルがかたよらないようにする
   */
  searchGroups?: {
    /** ログに出す名前 */
    label: string;
    primaryTypes: string[];
    /** Google の側で外してもらう主な種類 */
    excludedPrimaryTypes?: string[];
  }[];
  /** 種類で分かる、タグの必須条件に合わない店(主な種類で見る) */
  excludedTypes: ReadonlySet<string>;
  /**
   * 主な種類以外(サブの種類)に1つでも入っていたら外す種類。牛丼チェーン(なか卯・吉野家・すき家)は
   * 主な種類が「和食店」で、サブの種類に fast_food_restaurant・family_restaurant が付いているため
   */
  excludedAnyTypes: ReadonlySet<string>;
  /** AI の判定に使う追加の項目(口コミなど。料金区分は Enterprise + Atmosphere) */
  fields: ExtraPlaceField[];
  /** 近くのバーも探して数えるか */
  needsBars?: boolean;
  /**
   * 候補が少ないとき(夜など、人気順の20件が閉まった店で埋まったとき)に、営業中の店だけを
   * この言葉で追加で探す(例: 「居酒屋」)
   */
  openSearchKeyword: string;
  /** 店名でチェーン店(@/lib/data/chain-stores)を外すか */
  excludeChains?: boolean;
  /** AI に渡す前に、コードで外す店(家族: 店内で食べられない店・居酒屋チェーンなど) */
  excludePlace?: (place: RawPlace) => boolean;
}

/** タグごとの設定。 */
export interface RankTagConfig extends RankSearchConfig {
  /**
   * きびしく判定するタグ(デートなど)の設定。ないときは、点数0の店だけ外し、AI に聞けなかったときは
   * 通常の並びで出す。あるときは:
   * - 点数が minScore 未満の店と、AI が判定しなかった店は出さない
   * - AI に聞けなかった(時間切れ・エラー)ときは店を出さず、failureMessage を出す
   *   (判定していない店が「デート向き」として出るのを防ぐため)
   */
  strict?: { minScore: number; failureMessage: string };
  /** AI に選ばせる向き(デートの「初デート向き」など)。なければ label は使わない */
  labels?: readonly string[];
  /** 1店ぶんの、AI に渡すデータ(place_id は共通部分で足す) */
  candidate: (store: Store, raw: RawPlace | undefined, ctx: RankContext) => object;
  /** AI への指示。candidatesJson を差し込む */
  prompt: (candidatesJson: string, ctx: RankContext) => string;
  /** カード上部の帯に出す一言(例: 「💕 初デート向き」「🍻 飲み向き」) */
  highlight: (rank: AiRank) => string;
}

export interface AiRank {
  score: number;
  label: string | null;
  tags: string[];
  relaxed: boolean;
}

/** 「土曜 18:30」(日本時間) */
export function searchTimeLabel(now: number): string {
  const d = new Date(now + 9 * 60 * 60 * 1000);
  return `${DAY_NAMES[d.getUTCDay()]}曜 ${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/** 口コミの本文(最大3件・各200文字)。 */
export function reviewsOf(raw: RawPlace | undefined): string[] {
  return (raw?.reviews ?? [])
    .slice(0, REVIEWS_PER_PLACE)
    .map((r) => (r.originalText?.text ?? r.text?.text ?? "").replace(/\s+/g, " ").trim())
    .filter((t) => t.length > 0)
    .map((t) => t.slice(0, REVIEW_CHARS));
}

/**
 * 候補店の判定を AI(Gemini)に聞き、返事の JSON を返す。15秒を過ぎたら失敗(例外)にする。
 * 返事の形の確かめ(zod)は呼ぶ側で行う。
 */
export async function askRankModel(label: string, prompt: string, schema: object): Promise<unknown> {
  return Promise.race([
    generateJson({
      label,
      system: "あなたは飲食店データから、条件に合う店を判定する役です。指示どおりの JSON だけを返します。",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      schema,
      maxOutputTokens: 6000,
      timeoutMs: MODEL_TIMEOUT_MS,
    }),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out`)), RANK_TIMEOUT_MS),
    ),
  ]);
}

/** AI に渡す候補の数(15秒に収めるため)。 */
export { MAX_CANDIDATES as MAX_RANK_CANDIDATES };

/** AI の返事の形(タグに向きがあれば label も)。 */
function schemasFor(tag: RankTagConfig) {
  const labels = tag.labels as [string, ...string[]] | undefined;
  const item = z.object({
    place_id: z.string(),
    score: z.number().min(0).max(100),
    label: labels ? z.enum(labels) : z.string().optional(),
    tags: z.array(z.string()),
    relaxed: z.boolean(),
  });
  const properties: Record<string, object> = {
    place_id: { type: "STRING" },
    score: { type: "INTEGER" },
    ...(labels ? { label: { type: "STRING", enum: [...labels] } } : {}),
    tags: { type: "ARRAY", items: { type: "STRING" } },
    relaxed: { type: "BOOLEAN" },
  };
  const keys = Object.keys(properties);
  return {
    zod: z.object({ results: z.array(item) }),
    gemini: {
      type: "OBJECT",
      properties: {
        results: {
          type: "ARRAY",
          items: { type: "OBJECT", properties, required: keys, propertyOrdering: keys },
        },
      },
      required: ["results"],
    },
  };
}

/**
 * 候補店に AI で点数をつける。返すのは placeId ごとの結果。
 * AI に聞けなかった・返事の形が違った・15秒を過ぎたときは null(呼ぶ側は通常の並びで出す)。
 */
export async function rankWithAi(
  tag: RankTagConfig,
  stores: Store[],
  rawById: Map<string, RawPlace>,
  ctx: RankContext,
): Promise<Map<string, AiRank> | null> {
  const candidates = stores.slice(0, MAX_CANDIDATES);
  if (candidates.length === 0) return new Map();

  // id は長いので、AI には短い番号で渡す
  const data = candidates.map((store, i) => ({
    place_id: `s${i}`,
    ...tag.candidate(store, rawById.get(store.placeId), ctx),
  }));
  const schemas = schemasFor(tag);
  const startedAt = Date.now();
  const seconds = () => ((Date.now() - startedAt) / 1000).toFixed(1);

  try {
    const json = await askRankModel(
      `${tag.id}-rank`,
      tag.prompt(JSON.stringify(data), ctx),
      schemas.gemini,
    );
    const parsed = schemas.zod.safeParse(json);
    if (!parsed.success) throw new Error(`unexpected ${tag.id}-rank reply`);

    const ranks = new Map<string, AiRank>();
    for (const r of parsed.data.results) {
      const index = Number(r.place_id.replace(/^s/, ""));
      const store = Number.isInteger(index) ? candidates[index] : undefined;
      if (!store) continue;
      ranks.set(store.placeId, {
        score: Math.round(r.score),
        label: r.label ?? null,
        // 最大3つ・各8文字以内(仕様どおり。長いものは外す)
        tags: r.tags
          .map((t) => t.trim())
          .filter((t) => t.length > 0 && t.length <= 8)
          .slice(0, 3),
        relaxed: r.relaxed,
      });
    }
    // 調査用: 成功したこと・候補の数・かかった時間・店ごとの点数
    const scores = candidates
      .map((s) => {
        const r = ranks.get(s.placeId);
        return `${s.name}=${r ? `${r.score}${r.label ? `(${r.label})` : ""}` : "未判定"}`;
      })
      .join(", ");
    console.info(
      `[${tag.id}-rank] OK ${seconds()}s: ${stores.length} found, ${candidates.length} sent to AI, ` +
        `${ranks.size} ranked, ${[...ranks.values()].filter((r) => r.score > 0).length} with score > 0` +
        (stores.length > candidates.length
          ? ` (${stores.length - candidates.length} over the limit, not sent)`
          : ""),
    );
    console.info(`[${tag.id}-rank] scores: ${scores}`);
    return ranks;
  } catch (err) {
    const reason = err instanceof Error && err.message.includes("timed out") ? "TIMEOUT" : "ERROR";
    console.error(
      `[${tag.id}-rank] FAILED (${reason}) ${seconds()}s, ${candidates.length} candidates → ${tag.strict ? "show failure message" : "normal order"}`,
      err,
    );
    return null;
  }
}

/**
 * 点数の高い順に並べ、点数0(必須条件に合わない)の店を外し、帯の一言とタグをつける。
 * AI が点数をつけなかった店(候補の数の上限を超えた分など)は、後ろにそのまま並べる。
 * strict のタグは、minScore 未満の店と点数をつけなかった店を出さない。
 */
export function orderByRank(
  tag: RankTagConfig,
  stores: Store[],
  ranks: Map<string, AiRank>,
): Store[] {
  const scored = stores
    .filter((s) => ranks.has(s.placeId))
    .map((s) => ({ store: s, rank: ranks.get(s.placeId)! }))
    .filter(({ rank }) => rank.score >= (tag.strict?.minScore ?? 1))
    .sort((a, b) => b.rank.score - a.rank.score)
    .map(({ store, rank }) => ({ ...store, highlight: tag.highlight(rank), tags: rank.tags }));
  if (tag.strict) return scored;
  const unscored = stores.filter((s) => !ranks.has(s.placeId));
  return [...scored, ...unscored];
}
