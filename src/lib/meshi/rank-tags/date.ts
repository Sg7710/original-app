import { straightDistance } from "@/lib/meshi/derived";
import { fillDateRankingPrompt } from "@/lib/prompts/date-ranking";
import { reviewsOf, searchTimeLabel, type RankTagConfig } from "@/lib/meshi/ai-rank";

/** 「近くに2軒目のバーがある」とみなす距離。 */
export const SECOND_SPOT_RADIUS_M = 300;
/** 「2軒目」に数えるバーの種類。 */
export const SECOND_SPOT_TYPES = ["bar", "wine_bar", "cocktail_bar", "pub", "gastropub", "brewpub"];

/**
 * ※今は使っていない(12/3 にデートボタンは AI なし・種類だけで絞る方式に変更。@/lib/meshi/quick-picks)。
 *   AI 判定に戻すときのために残してある。RANK_TAGS に足せば使える。
 * デート: 範囲はいつもの設定どおり。AI が点数・向き(初デート向き／2回目以降向き)・タグをつける。
 * 許可リストの種類の店だけを候補にし、チェーン店は店名で外す。60点未満の店は出さない。
 */
export const DATE_TAG: RankTagConfig = {
  id: "date",
  // 許可リスト: この種類(主な種類)の店だけを候補にする。割烹・小料理屋とダイニングバーは Google に
  // 専用の種類がないので、和食店(japanese_restaurant)と ガストロパブ・ビストロ で代わりにする
  primaryTypes: [
    "cafe",
    "coffee_shop",
    "tea_house",
    "italian_restaurant",
    "gastropub",
    "bistro",
    "bar",
    "cocktail_bar",
    "lounge_bar",
    "wine_bar",
    "japanese_restaurant",
  ],
  // 主な種類は許可リストで絞るので、ここでは外すものはない
  excludedTypes: new Set(),
  // 牛丼チェーンなど(主な種類が和食店で、サブの種類にファストフード・ファミレスが付いている)
  excludedAnyTypes: new Set(["fast_food_restaurant", "family_restaurant"]),
  excludeChains: true,
  strict: { minScore: 60, failureMessage: "判定に失敗しました。もう一度お試しください" },
  fields: [
    "types",
    "reviews",
    "editorialSummary",
    "reservable",
    "outdoorSeating",
    "servesWine",
    "servesCoffee",
    "userRatingCount",
  ],
  needsBars: true,
  openSearchKeyword: "デート",
  labels: ["初デート向き", "2回目以降向き"],
  candidate: (store, raw, ctx) => ({
    name: store.name,
    genre: store.genre,
    price: store.price,
    travel_minutes: store.travelMinutes ?? store.walkMinutes,
    review_count: raw?.userRatingCount ?? null,
    editorial_summary: raw?.editorialSummary?.text ?? null,
    reservable: raw?.reservable ?? null,
    outdoor_seating: raw?.outdoorSeating ?? null,
    serves_wine: raw?.servesWine ?? null,
    serves_coffee: raw?.servesCoffee ?? null,
    // 半径300m以内のバーの数(自分自身は数えない)
    nearby_second_spots: ctx.bars.filter(
      (b) => b.id !== store.placeId && straightDistance(store, b) <= SECOND_SPOT_RADIUS_M,
    ).length,
    reviews: reviewsOf(raw),
  }),
  prompt: (json, ctx) => fillDateRankingPrompt(searchTimeLabel(ctx.now), json),
  highlight: (rank) => `💕 ${rank.label}`,
};
