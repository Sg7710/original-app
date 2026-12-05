import { z } from "zod";
import { withTagFields, type RawPlace } from "@/lib/google/places";
import type { FamilyJudge, Store } from "@/types/store";
import {
  askRankModel,
  MAX_RANK_CANDIDATES,
  reviewsOf,
  type RankSearchConfig,
} from "@/lib/meshi/ai-rank";
import { familyChainMarks, isFamilyExcludedChain } from "@/lib/data/family-chains";
import { fillFamilyRankingPrompt } from "@/lib/prompts/family-ranking";

/**
 * 家族ボタン・こどもモードの AI 判定(サーバー側だけで使う)。
 * 2つは同じ判定を共通で使い、AI(Gemini)の呼び出しは1回。どの店を出すかは @/lib/meshi/family-deck。
 */

/** 家族連れが行かない店の種類(Google の側で最初から返さないでもらう。主な種類で見る) */
const NOT_FAMILY_TYPES = [
  "japanese_izakaya_restaurant",
  "yakitori_restaurant",
  "bar",
  "pub",
  "wine_bar",
  "night_club",
  "internet_cafe",
  "karaoke",
];

/**
 * 探す店の種類。Google に実際に問い合わせて、使える種類であることを確認済み(12/4)。
 * 回転寿司・うどん・そば・しゃぶしゃぶ・お好み焼き・パンケーキなどは Google に専用の種類がないので、
 * 寿司店・麺の店・鍋の店などで拾う。ジャンルごとに3回に分けて探す(20件の枠を取り合わないように)。
 */
const FAMILY_SEARCH_GROUPS = [
  {
    label: "ファミレス・洋食・ファストフード",
    primaryTypes: [
      "family_restaurant",
      "fast_food_restaurant",
      "hamburger_restaurant",
      "pizza_restaurant",
      "chicken_restaurant",
      "american_restaurant",
      "western_restaurant",
      "diner",
      "italian_restaurant",
      "steak_house",
    ],
    excludedPrimaryTypes: NOT_FAMILY_TYPES,
  },
  {
    label: "寿司・麺・和食・中華",
    primaryTypes: [
      "sushi_restaurant",
      "ramen_restaurant",
      "noodle_shop",
      "japanese_restaurant",
      "tonkatsu_restaurant",
      "japanese_curry_restaurant",
      "chinese_restaurant",
    ],
    excludedPrimaryTypes: NOT_FAMILY_TYPES,
  },
  {
    label: "焼肉・鍋・カフェ・デザート",
    primaryTypes: [
      "yakiniku_restaurant",
      "korean_barbecue_restaurant",
      "hot_pot_restaurant",
      "buffet_restaurant",
      "cafe",
      "dessert_restaurant",
      "dessert_shop",
      "ice_cream_shop",
    ],
    excludedPrimaryTypes: NOT_FAMILY_TYPES,
  },
];

export const FAMILY_SEARCH: RankSearchConfig = {
  id: "family",
  primaryTypes: FAMILY_SEARCH_GROUPS.flatMap((g) => g.primaryTypes),
  searchGroups: FAMILY_SEARCH_GROUPS,
  excludedTypes: new Set(NOT_FAMILY_TYPES),
  excludedAnyTypes: new Set(["internet_cafe", "karaoke", "night_club"]),
  // 判定に使う項目(料金区分は Enterprise + Atmosphere。priceRange はいつもの検索で取っている)
  fields: withTagFields([
    "types",
    "reviews",
    "editorialSummary",
    "goodForChildren",
    "menuForChildren",
    "parkingOptions",
    "restroom",
    "dineIn",
    "takeout",
    "servesBeer",
    "servesWine",
    "servesDessert",
    "userRatingCount",
  ]),
  openSearchKeyword: "レストラン",
  // AI に渡す前にコードで外す: 店内で食べられない店(ほっともっと・ドミノ・ピザなど)と、
  // 居酒屋チェーン(串カツ田中・串家物語は除く)・快活CLUB
  excludePlace: (p) => p.dineIn === false || isFamilyExcludedChain(p.displayName?.text ?? ""),
};

/** こどもモードで、どのボタンでも出さない「お酒がメインの店」の種類 */
const ALCOHOL_MAIN_TYPES = new Set([
  "japanese_izakaya_restaurant",
  "yakitori_restaurant",
  "bar",
  "pub",
  "gastropub",
  "brewpub",
  "beer_garden",
  "wine_bar",
  "cocktail_bar",
  "lounge_bar",
  "night_club",
]);

/** お酒がメインの店か(こどもモードで、上のボタンの山から外す)。居酒屋チェーンも店名で外す。 */
export function isAlcoholMainStore(store: Store): boolean {
  return ALCOHOL_MAIN_TYPES.has(store.primaryType ?? "") || isFamilyExcludedChain(store.name);
}

/** 1店ぶんの、AI に渡すデータ(項目名はプロンプトに合わせる)。 */
function familyCandidate(store: Store, raw: RawPlace | undefined) {
  const parking = raw?.parkingOptions;
  return {
    name: store.name,
    genre: store.genre,
    price: store.price,
    travel_minutes: store.travelMinutes ?? store.walkMinutes,
    editorialSummary: raw?.editorialSummary?.text ?? null,
    goodForChildren: raw?.goodForChildren ?? null,
    menuForChildren: raw?.menuForChildren ?? null,
    // 店の駐車場(駐車場・立体駐車場・係員の駐車)があれば true。路上駐車は数えない
    // (駅前の店にも「駐車場」とついてしまうため)
    parkingOptions: parking
      ? !!(
          parking.freeParkingLot ||
          parking.paidParkingLot ||
          parking.freeGarageParking ||
          parking.paidGarageParking ||
          parking.valetParking
        )
      : null,
    restroom: raw?.restroom ?? null,
    dineIn: raw?.dineIn ?? null,
    takeout: raw?.takeout ?? null,
    servesBeer: raw?.servesBeer ?? null,
    servesWine: raw?.servesWine ?? null,
    servesDessert: raw?.servesDessert ?? null,
    review_count: raw?.userRatingCount ?? null,
    ...familyChainMarks(store.name),
    reviews: reviewsOf(raw),
  };
}

const RESULT_ITEM = z.object({
  place_id: z.string(),
  familyScore: z.number().min(0).max(100),
  kidsScore: z.number().min(0).max(100),
  familyExcluded: z.boolean(),
  kidsExcluded: z.boolean(),
});
const RESULT = z.object({ results: z.array(RESULT_ITEM) });

const ITEM_PROPERTIES = {
  place_id: { type: "STRING" },
  familyScore: { type: "INTEGER" },
  kidsScore: { type: "INTEGER" },
  familyExcluded: { type: "BOOLEAN" },
  kidsExcluded: { type: "BOOLEAN" },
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

/**
 * 候補店(先頭から最大25軒)を AI で判定する。返すのは placeId ごとの結果。
 * AI に聞けなかった・返事の形が違った・15秒を過ぎたときは null(呼ぶ側は店を出さずに失敗を伝える)。
 */
export async function judgeFamily(
  stores: Store[],
  rawById: Map<string, RawPlace>,
): Promise<Map<string, FamilyJudge> | null> {
  const candidates = stores.slice(0, MAX_RANK_CANDIDATES);
  if (candidates.length === 0) return new Map();
  // id は長いので、AI には短い番号で渡す
  const data = candidates.map((store, i) => ({
    place_id: `s${i}`,
    ...familyCandidate(store, rawById.get(store.placeId)),
  }));
  const startedAt = Date.now();
  const seconds = () => ((Date.now() - startedAt) / 1000).toFixed(1);
  try {
    const json = await askRankModel(
      "family-rank",
      fillFamilyRankingPrompt(JSON.stringify(data)),
      GEMINI_SCHEMA,
    );
    const parsed = RESULT.safeParse(json);
    if (!parsed.success) throw new Error("unexpected family-rank reply");
    const judged = new Map<string, FamilyJudge>();
    for (const r of parsed.data.results) {
      const index = Number(r.place_id.replace(/^s/, ""));
      const store = Number.isInteger(index) ? candidates[index] : undefined;
      if (!store) continue;
      judged.set(store.placeId, {
        familyScore: Math.round(r.familyScore),
        kidsScore: Math.round(r.kidsScore),
        familyExcluded: r.familyExcluded,
        kidsExcluded: r.kidsExcluded,
      });
    }
    // 調査用: かかった時間と、店ごとの判定
    const detail = candidates
      .map((s) => {
        const j = judged.get(s.placeId);
        if (!j) return `${s.name}=未判定`;
        const ex = `${j.familyExcluded ? "F外" : ""}${j.kidsExcluded ? "K外" : ""}`;
        return `${s.name}=F${j.familyScore}/K${j.kidsScore}${ex ? `(${ex})` : ""}`;
      })
      .join(", ");
    console.info(
      `[family-rank] OK ${seconds()}s: ${stores.length} found, ${candidates.length} sent, ${judged.size} judged`,
    );
    console.info(`[family-rank] ${detail}`);
    return judged;
  } catch (err) {
    console.error(`[family-rank] FAILED ${seconds()}s, ${candidates.length} candidates`, err);
    return null;
  }
}
