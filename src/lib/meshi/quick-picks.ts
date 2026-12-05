/**
 * スワイプ画面の上に並べる「あるある」ボタン(モーニング・ランチなど)。
 * 設定で表示するボタンを選び、押すとその条件のお店だけのスワイプになる。
 * ボタンはここに1つずつ足していく。
 */

export type QuickPickId =
  | "morning"
  | "lunch"
  | "date"
  | "drinking"
  | "cafe"
  | "local"
  | "chain"
  | "family";
/** AI 判定ボタンのタグ(タグごとの設定は @/lib/meshi/rank-tags。サーバー側だけで使う) */
export type AiRankTagId = "drinking";

interface QuickPickBase {
  id: QuickPickId;
  label: string;
  emoji: string;
  /** ボタンを押せる時間(日本時間、0時からの分) */
  usableFrom: number;
  usableUntil: number;
}

/** 時間帯で絞るボタン(モーニング・ランチ)。 */
export interface MealPick extends QuickPickBase {
  kind: "meal";
  /** Google マップの検索窓と同じように言葉でも探す(案④) */
  keyword: string;
  /** Google の「◯◯あり」の項目(案②)。false の店は外し、true の店を先に並べる */
  servesField: "servesBreakfast" | "servesLunch";
  /**
   * 営業時間での確かめ方(案①、日本時間、0時からの分)。
   * opensBy: until までに開店する営業時間がある(モーニング)
   * overlaps: from〜until のどこかで開いている営業時間がある(ランチ)
   */
  hours: { kind: "opensBy"; until: number } | { kind: "overlaps"; from: number; until: number };
}

/**
 * 口コミなどから AI が点数をつけて並べるボタン(デート・飲みなど。共通部分は @/lib/meshi/ai-rank)。
 * 範囲はいつものスワイプと同じ「移動手段＋何分」。
 */
export interface AiPick extends QuickPickBase {
  kind: "ai";
  rankTag: AiRankTagId;
  /** 設定画面に出す説明 */
  description: string;
  /** 「◯◯営業中のお店が見つかりませんでした」の◯◯ */
  suits: string;
}

/**
 * お店の種類(Google の type)だけで絞るボタン(カフェ・デートなど)。AI は使わない。
 * 範囲はいつものスワイプと同じ「移動手段＋何分」。
 */
export interface TypesPick extends QuickPickBase {
  kind: "types";
  /** 探す「主な種類」 */
  primaryTypes: string[];
  /** 主な種類でもサブの種類でも、1つでも付いていたら外す種類(ネットカフェなど) */
  excludedAnyTypes: string[];
  /**
   * 店名にこの言葉が入っていたら外す(種類の登録が間違っている店への保険)。
   * 全角・半角、大文字・小文字の違いは気にしなくてよい
   */
  excludedNameWords: string[];
  /**
   * この主な種類の店は、サブの種類に料理の種類が何も付いていない店だけ残す。
   * 「和食店」にはラーメン屋・寿司屋・居酒屋なども入っているため(デートで、割烹・小料理屋の代わりに使う)
   */
  plainOnlyTypes?: string[];
  /**
   * plainOnlyTypes の店(和食店など)だけ、店名にこの言葉が入っていたら外す。和食店には、うどん屋・
   * 定食屋なども「和食店」とだけ登録されていて、種類では見分けられないため。
   * ほかの種類の店には使わない(「イタリア食堂」などが消えないように)
   */
  plainOnlyExcludedNameWords?: string[];
  /**
   * 主な種類が primaryTypes とぴったり同じ店だけ残すか。Google は「和食店」で探すと、とんかつ店・
   * カレー店・和菓子屋など「和食店の仲間」の種類の店も返すため
   */
  exactPrimaryTypes?: boolean;
  /** 店名でチェーン店(@/lib/data/chain-stores)を外すか */
  excludeChains?: boolean;
  /**
   * excludeChains でも外さないチェーン店のカテゴリ(チェーン店リストの category。
   * 例: 飲みは「居酒屋」のチェーンを残す)
   */
  allowedChainCategories?: string[];
  /** カード上部の帯に出す一言(例: 「💕 デート」) */
  highlight?: string;
  /**
   * ジャンルごとに分けて探す(グループごとに人気順で1回ずつ)。Google は1回の検索で20件までしか
   * 返さないので、まとめて探すとラーメン屋・チェーン店などで枠が埋まり、イタリアンなどが入らない。
   * グループごとに分ければ、グループごとに20件の枠ができる。
   * ないときは primaryTypes 全部で、人気順と近い順の2回探す。
   */
  searchGroups?: {
    /** ログに出す名前 */
    label: string;
    primaryTypes: string[];
    /** Google の側で外してもらう主な種類(和食の中の寿司・ラーメンなど) */
    excludedPrimaryTypes?: string[];
  }[];
  /** 営業中の候補が少ないときに、営業中の店だけを追加で探す言葉 */
  keyword: string;
  /** 設定画面に出す説明 */
  description: string;
  /** 「営業中の◯◯が見つかりませんでした」の◯◯ */
  noun: string;
}

/**
 * 今いる都道府県の名物を出している店を探すボタン(地元)。名物の一覧は data/local-food.json。
 * 範囲はいつものスワイプと同じ「移動手段＋何分」。
 */
export interface LocalPick extends QuickPickBase {
  kind: "local";
  /** 設定画面に出す説明 */
  description: string;
}

/**
 * 近くのチェーン店だけを出すボタン。キーワードごとに営業中の店を探し(Text Search)、
 * チェーン店(リスト + 自動判定。@/lib/meshi/chain-detect)だけを残して近い順に並べる。AI は使わない。
 * 範囲はいつものスワイプと同じ「移動手段＋何分」。
 */
export interface ChainPick extends QuickPickBase {
  kind: "chain";
  /**
   * 探すキーワード(1つにつき Google を1回呼ぶ。20件ちょうど返ってきたキーワードだけ、
   * 続きのページ(+1回)も取る)
   */
  keywords: string[];
  /** 設定画面に出す説明 */
  description: string;
}

/**
 * 家族: 家族連れ(小学生以下の子ども連れ)で行きやすい店を、AI の判定で選ぶ。
 * 判定はこどもモードと共通(/api/stores/family。どの店を出すかは @/lib/meshi/family-deck)。
 */
export interface FamilyPick extends QuickPickBase {
  kind: "family";
  description: string;
}

export type QuickPick = MealPick | AiPick | TypesPick | LocalPick | ChainPick | FamilyPick;

const h = (hour: number, minute = 0) => hour * 60 + minute;

export const QUICK_PICKS: Record<QuickPickId, QuickPick> = {
  morning: {
    kind: "meal",
    id: "morning",
    label: "モーニング",
    emoji: "🍳",
    keyword: "モーニング",
    servesField: "servesBreakfast",
    usableFrom: h(5),
    usableUntil: h(10, 30),
    hours: { kind: "opensBy", until: h(10, 30) },
  },
  lunch: {
    kind: "meal",
    id: "lunch",
    label: "ランチ",
    emoji: "🍱",
    keyword: "ランチ",
    servesField: "servesLunch",
    // 11時の開店前から探せるように、30分前から押せる
    usableFrom: h(10, 30),
    usableUntil: h(14),
    hours: { kind: "overlaps", from: h(11), until: h(14) },
  },
  date: {
    kind: "types",
    id: "date",
    label: "デート",
    emoji: "👥",
    // 許可リスト: この種類(主な種類)の店だけ。Google に実際に問い合わせて存在を確認済み。
    // 割烹・小料理屋とダイニングバーは専用の種類がないので、和食店と ガストロパブ・ビストロ で代わりにする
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
    // サブの種類に1つでも付いていたら外す(主な種類がカフェやバーでも)
    excludedAnyTypes: [
      "ramen_restaurant",
      "chinese_noodle_restaurant",
      "noodle_shop",
      "sushi_restaurant",
      "yakiniku_restaurant",
      "korean_barbecue_restaurant",
      "yakitori_restaurant",
      "japanese_izakaya_restaurant",
      "hot_pot_restaurant",
      "hamburger_restaurant",
      "fast_food_restaurant",
      "family_restaurant",
      "internet_cafe",
      "karaoke",
    ],
    // 種類の登録が間違っているラーメン屋への保険
    excludedNameWords: [
      "ラーメン",
      "らーめん",
      "ら～めん",
      "ら〜めん",
      "拉麺",
      "中華そば",
      "油そば",
      "まぜそば",
      "つけ麺",
      "つけめん",
      "タンメン",
      "担々麺",
      "担担麺",
      "家系",
    ],
    // ジャンルごとに4回に分けて探す(1回押すと Google の検索4回 + 候補が少ないとき1回)
    searchGroups: [
      { label: "カフェ", primaryTypes: ["cafe", "coffee_shop", "tea_house"] },
      { label: "イタリアン", primaryTypes: ["italian_restaurant", "bistro", "gastropub"] },
      { label: "バー", primaryTypes: ["bar", "cocktail_bar", "lounge_bar", "wine_bar"] },
      {
        label: "和食",
        primaryTypes: ["japanese_restaurant"],
        // 「和食店の仲間」の種類(Google に実際に問い合わせて使えることを確認済み)
        excludedPrimaryTypes: [
          "sushi_restaurant",
          "ramen_restaurant",
          "chinese_noodle_restaurant",
          "noodle_shop",
          "japanese_izakaya_restaurant",
          "yakitori_restaurant",
          "yakiniku_restaurant",
          "tonkatsu_restaurant",
          "japanese_curry_restaurant",
          "dessert_shop",
        ],
      },
    ],
    // 福井で、ラーメン屋・寿司屋・居酒屋・鍋・お菓子屋が「和食店」として登録されていた
    plainOnlyTypes: ["japanese_restaurant"],
    // 和食店として登録されている、デート向きではない店(立ち食いうどん・定食屋・丼の店など)
    plainOnlyExcludedNameWords: [
      "うどん",
      "饂飩",
      // 「麺家 まるきん」(うどん屋)のように、店名に「うどん」がない麺の店(麺家・麺屋・麺処)
      "麺",
      "そば",
      "蕎麦",
      "立ち食い",
      "立食い",
      "立喰",
      "定食",
      "食堂",
      "丼",
      "弁当",
      "おにぎり",
      "おむすび",
      "お茶漬け",
      "とんかつ",
      "カレー",
    ],
    exactPrimaryTypes: true,
    excludeChains: true,
    keyword: "デート",
    highlight: "💕 デート",
    description: "カフェ・イタリアン・バー・和食のお店だけを表示します(チェーン店は除く)",
    noun: "デート向きのお店",
    // 一日中押せる(閉まっている店は検索の時点で外れる)
    usableFrom: 0,
    usableUntil: h(24),
  },
  cafe: {
    kind: "types",
    id: "cafe",
    label: "カフェ",
    emoji: "☕",
    // Google に実際に問い合わせて存在を確認した種類。チェーン(スタバ・コメダ)・純喫茶は
    // coffee_shop か cafe。「喫茶店」「漫画喫茶」という種類は Google にない
    primaryTypes: ["cafe", "coffee_shop", "tea_house", "cat_cafe", "dog_cafe"],
    // ネットカフェ・漫画喫茶(快活CLUB・アプレシオなど)は主な種類が internet_cafe で、サブの種類に
    // cafe や karaoke が付いていることがある
    excludedAnyTypes: ["internet_cafe", "karaoke"],
    excludedNameWords: [
      "快活CLUB",
      "自遊空間",
      "アプレシオ",
      "カスタマカフェ",
      "ポパイ",
      "ネットカフェ",
      "インターネットカフェ",
      "漫画喫茶",
      "まんが喫茶",
      "マンガ喫茶",
    ],
    keyword: "カフェ",
    description: "カフェ・喫茶店だけを表示します",
    noun: "カフェ・喫茶店",
    usableFrom: 0,
    usableUntil: h(24),
  },
  local: {
    kind: "local",
    id: "local",
    label: "地元",
    emoji: "📍",
    description: "今いる都道府県の名物を出しているお店を表示します",
    usableFrom: 0,
    usableUntil: h(24),
  },
  chain: {
    kind: "chain",
    id: "chain",
    label: "チェーン店",
    emoji: "🏪",
    keywords: ["回転寿司", "カフェ", "ファストフード", "ファミレス", "牛丼", "ラーメン"],
    description: "近くのチェーン店だけを表示します",
    usableFrom: 0,
    usableUntil: h(24),
  },
  family: {
    kind: "family",
    id: "family",
    label: "家族",
    emoji: "👨‍👩‍👧",
    description: "子ども連れの家族で行きやすいお店を、口コミなどから AI が選んで表示します",
    usableFrom: 0,
    usableUntil: h(24),
  },
  drinking: {
    // 12/3 に AI の判定をやめ、種類とチェーン店リストで選ぶ方式にした(試し)。
    // AI の判定に戻すときは kind: "ai", rankTag: "drinking" に戻す(設定は @/lib/meshi/rank-tags/drinking)
    kind: "types",
    id: "drinking",
    label: "飲み",
    emoji: "🍻",
    // 種類で「飲む店」とはっきり分かるものだけ(Google に実際に問い合わせて存在を確認済み)。
    // 「和食店」「飲食店」は定食屋・ランチの店がまざるので入れない(お好み焼き・おでん・串カツの店の
    // 多くは「飲食店」として登録されているので、出なくなる)
    primaryTypes: [
      "japanese_izakaya_restaurant",
      "yakitori_restaurant",
      "pub",
      "gastropub",
      "brewpub",
      "beer_garden",
      "bar",
      "wine_bar",
      "seafood_restaurant",
      "hot_pot_restaurant",
    ],
    // ジャンルごとに3回に分けて探す(Google の20件の枠を取り合わないように)
    searchGroups: [
      {
        label: "居酒屋・焼き鳥",
        primaryTypes: ["japanese_izakaya_restaurant", "yakitori_restaurant"],
      },
      {
        label: "バー・パブ",
        primaryTypes: ["pub", "gastropub", "brewpub", "beer_garden", "bar", "wine_bar"],
      },
      { label: "海鮮・鍋", primaryTypes: ["seafood_restaurant", "hot_pot_restaurant"] },
    ],
    // 主な種類が上のどれかとぴったり同じ店だけ(Google は仲間の種類の店も返すため)
    exactPrimaryTypes: true,
    // サブの種類に1つでも付いていたら外す(牛丼・ファミレス・ラーメン・カフェ・カラオケなど)
    excludedAnyTypes: [
      "fast_food_restaurant",
      "family_restaurant",
      "ramen_restaurant",
      "chinese_noodle_restaurant",
      "cafe",
      "coffee_shop",
      "internet_cafe",
      "karaoke",
      "night_club",
    ],
    excludedNameWords: ["ラーメン", "らーめん", "中華そば"],
    // チェーン店は、居酒屋のチェーン(鳥貴族・魚民など)だけ残す
    excludeChains: true,
    allowedChainCategories: ["居酒屋"],
    keyword: "居酒屋",
    highlight: "🍻 飲み",
    description: "居酒屋・焼き鳥・バー・パブ・海鮮・鍋のお店を表示します",
    noun: "みんなで飲めるお店",
    usableFrom: 0,
    usableUntil: h(24),
  },
};

export const QUICK_PICK_IDS = Object.keys(QUICK_PICKS) as QuickPickId[];
/** 設定でまだ選んだことがないときに出すボタン */
export const DEFAULT_QUICK_PICKS: QuickPickId[] = [
  "morning",
  "lunch",
  "date",
  "drinking",
  "cafe",
  "local",
  "family",
];

/** 「営業中の◯◯が見つかりませんでした」などに使う、ボタンで探したお店の呼び方。 */
export function quickPickStoresNoun(pick: QuickPick): string {
  if (pick.kind === "ai") return `${pick.suits}お店`;
  if (pick.kind === "types") return pick.noun;
  if (pick.kind === "local") return "地元の名物のお店";
  if (pick.kind === "chain") return "チェーン店";
  if (pick.kind === "family") return "家族で行きやすいお店";
  return `${pick.label}をやっているお店`;
}

/** 日本時間の曜日(0 = 日曜)と、0時からの分。サーバーが海外にあっても日本時間で考える。 */
export function jstClock(now: number = Date.now()): { day: number; minutes: number } {
  const d = new Date(now + 9 * 60 * 60 * 1000);
  return { day: d.getUTCDay(), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

export function isQuickPickUsable(pick: QuickPick, now: number = Date.now()): boolean {
  const { minutes } = jstClock(now);
  return minutes >= pick.usableFrom && minutes < pick.usableUntil;
}

/** 「5:00〜10:30」のような表示。 */
export function clockLabel(minutes: number): string {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}

export function usableLabel(pick: QuickPick): string {
  if (pick.usableFrom === 0 && pick.usableUntil >= h(24)) return "いつでも";
  return `${clockLabel(pick.usableFrom)}〜${clockLabel(pick.usableUntil)}`;
}
