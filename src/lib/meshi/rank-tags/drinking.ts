import { fillDrinkingRankingPrompt } from "@/lib/prompts/drinking-ranking";
import { reviewsOf, type RankTagConfig } from "@/lib/meshi/ai-rank";

/**
 * 飲み(3〜5人でワイワイ飲める1軒目): 範囲はいつもの設定どおり。
 * AI が点数とタグをつける(向きの label はない)。
 */
export const DRINKING_TAG: RankTagConfig = {
  id: "drinking",
  // 居酒屋・焼き鳥・パブ・バル・もつ鍋・海鮮居酒屋など。お好み焼き・おでん・串カツは Google に
  // 種類がなく「居酒屋」「飲食店」として登録されているので、restaurant などで拾う
  primaryTypes: [
    "japanese_izakaya_restaurant",
    "yakitori_restaurant",
    "pub",
    "gastropub",
    "brewpub",
    "beer_garden",
    "bar",
    "wine_bar",
    "spanish_restaurant",
    "hot_pot_restaurant",
    "seafood_restaurant",
    "japanese_restaurant",
    "restaurant",
  ],
  // ジャンルごとに4回に分けて探す(Google に実際に問い合わせて、使える種類であることを確認済み)。
  // まとめて探すと、「和食店」「飲食店」の20件の枠がラーメン屋などで埋まっていた
  searchGroups: [
    {
      label: "居酒屋・焼き鳥",
      primaryTypes: ["japanese_izakaya_restaurant", "yakitori_restaurant"],
    },
    {
      label: "バー・パブ",
      primaryTypes: [
        "pub",
        "gastropub",
        "brewpub",
        "beer_garden",
        "bar",
        "wine_bar",
        "spanish_restaurant",
      ],
    },
    {
      label: "海鮮・鍋・和食",
      primaryTypes: ["seafood_restaurant", "hot_pot_restaurant", "japanese_restaurant"],
      // 「和食店の仲間」で飲みに向かない種類と、居酒屋・焼き鳥(上で探す)は Google の側で外す
      excludedPrimaryTypes: [
        "ramen_restaurant",
        "chinese_noodle_restaurant",
        "noodle_shop",
        "tonkatsu_restaurant",
        "japanese_curry_restaurant",
        "dessert_shop",
        "yakiniku_restaurant",
        "korean_barbecue_restaurant",
        "japanese_izakaya_restaurant",
        "yakitori_restaurant",
      ],
    },
    {
      // お好み焼き・おでん・串カツは Google に種類がなく「飲食店」として登録されている
      label: "その他の飲食店",
      primaryTypes: ["restaurant"],
      // ほかのグループで探す種類と、飲みに向かない種類は Google の側で外す
      excludedPrimaryTypes: [
        "japanese_izakaya_restaurant",
        "yakitori_restaurant",
        "pub",
        "gastropub",
        "brewpub",
        "beer_garden",
        "bar",
        "wine_bar",
        "spanish_restaurant",
        "seafood_restaurant",
        "hot_pot_restaurant",
        "japanese_restaurant",
        "sushi_restaurant",
        "ramen_restaurant",
        "chinese_noodle_restaurant",
        "noodle_shop",
        "tonkatsu_restaurant",
        "japanese_curry_restaurant",
        "cafe",
        "coffee_shop",
        "tea_house",
        "bakery",
        "dessert_shop",
        "cake_shop",
        "ice_cream_shop",
        "donut_shop",
        "fast_food_restaurant",
        "hamburger_restaurant",
        "family_restaurant",
        "yakiniku_restaurant",
        "korean_barbecue_restaurant",
        "sandwich_shop",
        "breakfast_restaurant",
        "brunch_restaurant",
      ],
    },
  ],
  // 仕様の「必須条件2」のうち種類で判定できるもの(Google に実際に問い合わせて存在を確認済み)。
  // 回転寿司・高級寿司(どちらも sushi_restaurant)、割烹・カウンターのみの和食、落ち着いたバーは
  // 種類では区別できないので AI に任せる
  excludedTypes: new Set([
    "yakiniku_restaurant",
    "korean_barbecue_restaurant",
    "ramen_restaurant",
    "chinese_noodle_restaurant",
    "cafe",
    "coffee_shop",
    "tea_house",
    "dessert_shop",
    "cake_shop",
    "bakery",
    "ice_cream_shop",
    "donut_shop",
    "fast_food_restaurant",
    "hamburger_restaurant",
    "family_restaurant",
    "fine_dining_restaurant",
  ]),
  excludedAnyTypes: new Set(["fast_food_restaurant", "family_restaurant"]),
  fields: [
    "types",
    "reviews",
    "editorialSummary",
    "servesBeer",
    "servesWine",
    "servesCocktails",
    "goodForGroups",
    "userRatingCount",
  ],
  openSearchKeyword: "居酒屋",
  candidate: (store, raw) => ({
    name: store.name,
    genre: store.genre,
    price: store.price,
    travel_minutes: store.travelMinutes ?? store.walkMinutes,
    review_count: raw?.userRatingCount ?? null,
    editorial_summary: raw?.editorialSummary?.text ?? null,
    serves_beer: raw?.servesBeer ?? null,
    serves_wine: raw?.servesWine ?? null,
    serves_cocktails: raw?.servesCocktails ?? null,
    good_for_groups: raw?.goodForGroups ?? null,
    reviews: reviewsOf(raw),
  }),
  prompt: (json) => fillDrinkingRankingPrompt(json),
  highlight: () => "🍻 飲み向き",
};
