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
  /** まだ作っていないモードは押せない */
  available: boolean;
}

/** 設定画面に並べるモードのボタン(custom はボタンにしない) */
export const DISPLAY_MODES: DisplayModeOption[] = [
  { id: "standard", label: "ふつう", note: "いまの見た目", textSize: "standard", available: true },
  { id: "senior", label: "シニア", note: "文字・ボタン 大", textSize: "large", available: true },
  {
    id: "lowVision",
    label: "見えにくい方",
    note: "文字・ボタン 特大",
    textSize: "xlarge",
    available: true,
  },
  { id: "kids", label: "こども", note: "あとで追加", textSize: "standard", available: false },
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
 * 違えば custom(どのモードとも合わない)にする。
 */
export function modeAfterTextSizeChange(mode: DisplayMode, textSize: TextSize): DisplayMode {
  const current = DISPLAY_MODES.find((m) => m.id === mode);
  return current && current.textSize === textSize ? mode : "custom";
}

/**
 * 文字の大きさを、読み込みの最初(画面を描く前)に当てるために覚えておく場所。
 * 設定はアカウントに保存するが、読み終えるまでの一瞬だけ標準の大きさで表示されないように、
 * この端末にも覚えておく(@/app/layout の最初のスクリプトで読む)。
 */
export const TEXT_SIZE_STORAGE_KEY = "meshi:textSize";
