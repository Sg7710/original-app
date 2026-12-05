
export interface StorePhoto {
  url: string;
  attribution: string;
}

export interface Store {
  placeId: string;
  name: string;
  genre: string;
  /** Google の「主な種類」(例: "ramen_restaurant")。こどもモードでお酒の店を外すのに使う */
  primaryType?: string;
  /** Display label: "¥1,000〜2,000" when Google has a price range, else "¥"–"¥¥¥", else null. */
  price: string | null;
  /**
   * Price band from the lower end of Google's price range:
   * 1 = under ¥2,000, 2 = ¥2,000s, 3 = ¥3,000–5,999, 4 = ¥6,000+.
   * null when Google only has the vague ¥/¥¥ level (or nothing).
   */
  priceTier: 1 | 2 | 3 | 4 | null;
  photoUrl: string;
  photoAttribution: string;
  /** All photos for the card's tap-through, starting with photoUrl's. */
  photos: StorePhoto[];
  lat: number;
  lng: number;
  /** null when the walk time wasn't computed (e.g. stores re-fetched for the like history). */
  walkMinutes: number | null;
  /** ISO time the store opens next, or null if it's open now. */
  opensAt: string | null;
  /** Open right now, per Google at fetch time; null when Google has no hours. */
  openNow: boolean | null;
  /** ISO time an open store closes next (so lists can mark it closed later); null if unknown. */
  closesAt: string | null;
  /** The store's own homepage (http/https only); null when Google has none. */
  websiteUrl: string | null;
  /**
   * カードのジャンルの横に出す一言。Grill me の外せない条件を口コミで確かめた店なら
   * 「✓ 口コミに「食べ放題」」、モーニングのボタンで探した店なら「☕ モーニング 7:00〜」など。
   */
  highlight?: string;
  /** デートのボタンで AI がつけた、確かめられた特徴(最大3つ。例: 「静かめ」「ソファ席」) */
  tags?: string[];
  /**
   * 探したときの移動手段での、Google の本当の移動時間(分)。カードの「◯分」にそのまま使う
   * (同じ計算を二重に払わないため)。探したあとで移動手段を変えたら使わない。
   */
  travelMinutes?: number;
  /**
   * 家族・こどもの AI 判定の結果(家族ボタンとこどもモードで共通。@/lib/meshi/family-rank)。
   * 家族ボタンは familyScore 順、こどもモードは kidsScore 順に並べる。
   */
  family?: FamilyJudge;
  /** ひとことタグの材料(@/lib/meshi/store-tags) */
  tagInput?: StoreTagInput;
  /** 現金のみの店(Google の paymentOptions.acceptsCashOnly。AI は使わない) */
  cashOnly?: boolean;
}

export interface FamilyJudge {
  /** 親目線: 家族連れで行きやすいか(0〜100) */
  familyScore: number;
  /** 子ども目線: 子どもが喜びそうか(0〜100) */
  kidsScore: number;
  familyExcluded: boolean;
  kidsExcluded: boolean;
}

/**
 * ひとことタグの材料(お店を探したときに一緒に取った口コミなど)。サーバーが入れ、画面は
 * /api/stores/tags に送り返すだけ(表示しない)。口コミも説明もない店には入らない。
 */
export interface StoreTagInput {
  primaryType: string | null;
  editorialSummary: string | null;
  /** Google が口コミ全体を AI でまとめた文章(口コミ5件より多くの口コミがもとになっている) */
  reviewSummary: string | null;
  /** 口コミの本文(最大5件) */
  reviews: string[];
  servesBeer: boolean | null;
  servesWine: boolean | null;
  servesDessert: boolean | null;
  menuForChildren: boolean | null;
  goodForGroups: boolean | null;
  reservable: boolean | null;
}

/** AI と名物の照合で作った、ひとことタグ(表示のしかたは @/lib/meshi/store-tags の displayTags) */
export interface StoreTags {
  /** 名物・売り(1つまで) */
  specialty: string | null;
  /** 体験(最大2つ) */
  experience: string[];
  /** 雰囲気・席(最大2つ) */
  atmosphere: string[];
  /** 注意(「行列あり」。最大1つ) */
  caution: string[];
}
