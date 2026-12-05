/**
 * 見やすさ・使いやすさの設定(モードと文字・ボタンの大きさ)。
 * モードは「よく使う組み合わせをまとめて選ぶボタン」。選ぶと文字の大きさなどがまとめて変わり、
 * そのあと大きさだけ変えることもできる。
 */

/**
 * custom = モードを選んだあとに、大きさなどを自分で変えて、どのモードとも合わなくなった状態
 * (モードのボタンはどれも選ばれていない表示になる)
 */
export type DisplayMode = "standard" | "senior" | "lowVision" | "kids" | "custom";
export type TextSize = "standard" | "large" | "xlarge";

export interface DisplayModeOption {
  id: DisplayMode;
  label: string;
  /** ボタンの下の小さい説明 */
  note: string;
  /** このモードを選んだときの文字・ボタンの大きさ */
  textSize: TextSize;
  /**
   * 大きさ以外の変更も含むモード(シニアなど)。大きさだけ変えても、モードは選ばれたままにする
   * (外すと、言葉の置きかえなども全部オフになるため)
   */
  hasFeatures: boolean;
  /** まだ作っていないモードは押せない */
  available: boolean;
  /** 大きさ以外の変更の説明(hasFeatures のモード。選んだあとの説明「◯◯・文字 大」に使う) */
  featureNote?: string;
}

/** 設定画面に並べるモードのボタン(custom はボタンにしない) */
export const DISPLAY_MODES: DisplayModeOption[] = [
  {
    id: "standard",
    label: "ふつう",
    note: "いまの見た目",
    textSize: "standard",
    hasFeatures: false,
    available: true,
  },
  {
    id: "senior",
    label: "シニア",
    note: "かんたん表示・文字 大",
    textSize: "large",
    hasFeatures: true,
    available: true,
    featureNote: "かんたん表示",
  },
  {
    id: "lowVision",
    label: "見えにくい方",
    note: "はっきり表示・文字 特大",
    textSize: "xlarge",
    // 濃い文字・太い枠・無地の背景・アイコンに文字を添える(globals.css と各画面の useLowVisionMode)
    hasFeatures: true,
    available: true,
    featureNote: "はっきり表示",
  },
  {
    id: "kids",
    label: "こども",
    note: "子ども向きのお店・ふりがな",
    textSize: "standard",
    // さがす画面の山を子ども向きの店にする・アプリの文字をやさしい言葉にして、漢字に読みを付ける
    // (@/components/Furi)
    hasFeatures: true,
    available: true,
    featureNote: "子ども向きのお店・ふりがな",
  },
];

export const TEXT_SIZES: { id: TextSize; label: string }[] = [
  { id: "standard", label: "標準" },
  { id: "large", label: "大" },
  { id: "xlarge", label: "特大" },
];

export const DISPLAY_MODE_IDS: DisplayMode[] = [...DISPLAY_MODES.map((m) => m.id), "custom"];
export const TEXT_SIZE_IDS = TEXT_SIZES.map((s) => s.id);

/**
 * 大きさを自分で変えたときのモード。今のモードの大きさと同じなら今のモードのまま、
 * 違えば custom(どのモードとも合わない)にする。ただし大きさ以外の変更も含むモード(シニア・見えにくい方)は
 * 選ばれたままにする。
 */
export function modeAfterTextSizeChange(mode: DisplayMode, textSize: TextSize): DisplayMode {
  const current = DISPLAY_MODES.find((m) => m.id === mode);
  if (!current) return "custom";
  return current.hasFeatures || current.textSize === textSize ? mode : "custom";
}

/** モードのボタンの説明。選ばれているシニア・こどもは、いまの大きさを出す(大きさだけ変えたとき用)。 */
export function displayModeNote(option: DisplayModeOption, selected: TextSize | null): string {
  if (!option.hasFeatures || selected === null) return option.note;
  const size = TEXT_SIZES.find((s) => s.id === selected)?.label ?? "";
  return `${option.featureNote}・文字 ${size}`;
}

/** シニアモードで、スワイプ画面の上に残すボタン(ほかは隠す)。 */
export const SENIOR_QUICK_PICKS = ["morning", "lunch", "cafe", "local"];
/** こどもモードで隠すボタン(お酒・大人向け) */
export const KIDS_HIDDEN_QUICK_PICKS = ["drinking", "date"];

/**
 * モードごとに、スワイプ画面の上と設定の一覧に出すボタン(出さないボタンのオン・オフは覚えたまま)。
 */
export function quickPicksForMode<T extends string>(mode: DisplayMode, ids: readonly T[]): T[] {
  if (mode === "senior") return ids.filter((id) => SENIOR_QUICK_PICKS.includes(id));
  if (mode === "kids") return ids.filter((id) => !KIDS_HIDDEN_QUICK_PICKS.includes(id));
  return [...ids];
}

/**
 * 値段を、記号を使わない書き方にする(シニアモード)。
 * 「¥1,000〜2,000」→「1,000〜2,000円」、「¥1〜1,000」→「1,000円まで」、「¥10,000〜」→「10,000円から」
 */
export function plainPrice(price: string): string {
  // 金額がなく「¥」「¥¥」だけ(Google の価格帯の目安)のときは、言葉で言う
  const level = price.trim().match(/^[¥￥]+$/)?.[0].length;
  if (level) return level === 1 ? "値段は安め" : level === 2 ? "値段はふつう" : "値段は高め";
  const s = price.replace(/[¥￥]/g, "").trim();
  const m = s.match(/^([\d,]+)?\s*[〜~]\s*([\d,]+)?$/);
  if (!m) return s.endsWith("円") ? s : `${s}円`;
  const [, low, high] = m;
  if (high && (!low || low === "1")) return `${high}円まで`;
  if (low && !high) return `${low}円から`;
  return `${low}〜${high}円`;
}

/**
 * シニアモードでの言葉の置きかえ(英語・カタカナ・操作の言葉を減らす)。長いものから順に置きかえる。
 */
const SENIOR_WORDS: [string, string][] = [
  ["あなた専用のスワイプ", "あなたに合うお店の一覧"],
  ["スワイプで右にした店", "「食べたい」を押した店"],
  ["いつものスワイプ", "いつもの探し方"],
  ["みんなでスワイプ", "みんなで決める"],
  ["これでスワイプ", "これで探す"],
  ["スワイプ画面", "さがす画面"],
  ["Grill me への返事", "AIへの返事"],
  ["Grill me をやめて", "AIへの相談をやめて"],
  ["Grill me で", "AIに相談して"],
  ["Grill me: ", "AIに相談: "],
  ["Grill me", "AIに相談"],
  ["パスしました", "見送りました"],
  ["パスした", "見送った"],
];

/** シニアモードの言葉に置きかえる。 */
export function seniorWords(text: string): string {
  return SENIOR_WORDS.reduce((t, [from, to]) => t.split(from).join(to), text);
}

/** 移動時間を、文章で読める書き方にする(シニアモード)。「徒歩約5分」→「歩いて約5分」 */
export function plainTravel(label: string): string {
  return label
    .replace(/^徒歩/, "歩いて")
    .replace(/^自転車/, "自転車で")
    .replace(/^車/, "車で");
}

/**
 * 文字の大きさを、読み込みの最初(画面を描く前)に当てるために覚えておく場所。
 * 設定はアカウントに保存するが、読み終えるまでの一瞬だけ標準の大きさで表示されないように、
 * この端末にも覚えておく(@/app/layout の最初のスクリプトで読む)。
 */
export const TEXT_SIZE_STORAGE_KEY = "meshi:textSize";
