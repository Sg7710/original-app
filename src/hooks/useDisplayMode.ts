"use client";

import { useAccount } from "@/hooks/useAccount";
import { seniorWords } from "@/lib/meshi/display";

/**
 * シニアモードか(言葉の置きかえ・スワイプしなくても使える・上のボタンを減らすなど)。
 * 中身は @/lib/meshi/display と、使う画面それぞれ。
 */
export function useSeniorMode(): boolean {
  return useAccount().settings.displayMode === "senior";
}

/** 見えにくい方モードか(はっきり表示: 濃い文字・太い枠・無地の背景・アイコンに文字を添える)。 */
export function useLowVisionMode(): boolean {
  return useAccount().settings.displayMode === "lowVision";
}

/** こどもモードか(さがす画面の山を子ども向きの店にする・上のボタンでお酒の店を出さない)。 */
export function useKidsMode(): boolean {
  return useAccount().settings.displayMode === "kids";
}

/**
 * 画面の言葉を、シニアモードのときだけ置きかえる関数を返す(「いつものスワイプ」→「いつもの探し方」など)。
 * ふつうのモードでは、そのまま返す。
 */
export function useSeniorWords(): (text: string) => string {
  const senior = useSeniorMode();
  return senior ? seniorWords : (text) => text;
}
