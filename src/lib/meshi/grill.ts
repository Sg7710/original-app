import type { MaxPriceTier } from "@/hooks/useAccount";

/**
 * Grill me(気分を聞いてオーダーメイドのスワイプを作る)で、AI が選んでよいお店の種類。
 * Google Places の種類(Table A)のうち、日本の飲食店で使われそうなもの。AI にはこの中からしか
 * 選ばせないので、存在しない種類を Google に送ることはない。
 */
export const GRILL_PLACE_TYPES = {
  restaurant: "飲食店全般",
  japanese_restaurant: "和食",
  japanese_izakaya_restaurant: "居酒屋",
  sushi_restaurant: "寿司",
  ramen_restaurant: "ラーメン",
  noodle_shop: "麺類（そば・うどんなど）",
  japanese_curry_restaurant: "カレー",
  tonkatsu_restaurant: "とんかつ",
  yakiniku_restaurant: "焼肉",
  yakitori_restaurant: "焼き鳥",
  seafood_restaurant: "海鮮",
  steak_house: "ステーキ",
  hamburger_restaurant: "ハンバーガー",
  chicken_restaurant: "鶏料理",
  hot_pot_restaurant: "鍋",
  soup_restaurant: "スープ",
  korean_restaurant: "韓国料理",
  korean_barbecue_restaurant: "韓国焼肉",
  chinese_restaurant: "中華",
  chinese_noodle_restaurant: "中華麺",
  dumpling_restaurant: "餃子",
  thai_restaurant: "タイ料理",
  vietnamese_restaurant: "ベトナム料理",
  indian_restaurant: "インド料理",
  italian_restaurant: "イタリアン",
  pizza_restaurant: "ピザ",
  french_restaurant: "フレンチ",
  spanish_restaurant: "スペイン料理",
  bistro: "ビストロ",
  western_restaurant: "洋食",
  fine_dining_restaurant: "高級レストラン",
  family_restaurant: "ファミレス",
  buffet_restaurant: "ビュッフェ・バイキング",
  fast_food_restaurant: "ファストフード",
  salad_shop: "サラダ",
  vegetarian_restaurant: "ベジタリアン",
  breakfast_restaurant: "朝ごはん",
  brunch_restaurant: "ブランチ",
  cafe: "カフェ",
  coffee_shop: "コーヒー",
  tea_house: "お茶・甘味処",
  bakery: "パン屋",
  cake_shop: "ケーキ",
  pastry_shop: "洋菓子",
  dessert_shop: "スイーツ",
  dessert_restaurant: "デザート",
  ice_cream_shop: "アイス",
  donut_shop: "ドーナツ",
  bar: "バー",
  wine_bar: "ワインバー",
  cocktail_bar: "カクテルバー",
  pub: "パブ",
  gastropub: "ガストロパブ",
  brewpub: "クラフトビール",
} as const;

export type GrillPlaceType = keyof typeof GRILL_PLACE_TYPES;
export const GRILL_PLACE_TYPE_KEYS = Object.keys(GRILL_PLACE_TYPES) as [
  GrillPlaceType,
  ...GrillPlaceType[],
];

/** AI が会話から決めた、お店を探す条件。 */
export interface GrillConditions {
  /** 画面に出す気分の言葉(例: 「さっぱり」「おしゃれ」) */
  moods: string[];
  /** Google の種類で探す分 */
  types: GrillPlaceType[];
  /** Google マップの検索窓と同じように言葉で探す分(例: 「おしゃれ カフェ」) */
  keyword: string;
  /**
   * 「食べ放題」「個室」のように、言葉でしか探せない外せない条件(なければ null)。
   * あれば種類だけで探す分を使わず、言葉で探した店の口コミを AI が読んで、当てはまる店だけ残す。
   */
  mustHave: string | null;
  maxPriceTier: MaxPriceTier;
}

/** 会話の1つの発言。 */
export interface GrillMessage {
  role: "user" | "assistant";
  text: string;
  /** AI の質問のときだけ: ボタンで答えられる候補(押すとその言葉で返事する) */
  choices?: string[];
}

/** AI の1回の返事。done なら conditions が入っている。 */
export interface GrillReply {
  text: string;
  /** 質問への答えの候補(2〜4個)。条件が決まったときは空 */
  choices: string[];
  done: boolean;
  conditions: GrillConditions | null;
}

/** 答えの候補1つの長さの上限(ボタンに収まるように)。 */
export const GRILL_CHOICE_MAX = 16;

/** AI に聞かせる質問の上限。これを超えたら、その時点で条件を決めてもらう。 */
export const GRILL_MAX_QUESTIONS = 5;
/** 1回の発言の長さの上限(長文で料金がふくらまないように)。 */
export const GRILL_MESSAGE_MAX = 200;
