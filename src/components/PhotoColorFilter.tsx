"use client";

import { useAccount } from "@/hooks/useAccount";
import { correctionMatrix, feColorMatrixValues } from "@/lib/meshi/cvd-filter";

const FILTER_ID = "meshi-photo-cvd";

/** 写真の色補正をかけるか(見えにくい方モードで、本人がオンにしたときだけ)。 */
function useCorrection() {
  const { settings } = useAccount();
  return settings.displayMode === "lowVision" && settings.photoCorrection.on
    ? settings.photoCorrection
    : null;
}

/**
 * 写真の色補正のフィルター(SVG の feColorMatrix)。画面に1つだけ置く(DisplayPrefs)。
 * 計算式と出典は @/lib/meshi/cvd-filter。
 */
export function PhotoColorFilterDefs() {
  const c = useCorrection();
  if (!c) return null;
  return (
    <svg aria-hidden width="0" height="0" style={{ position: "absolute" }} focusable="false">
      <filter id={FILTER_ID} colorInterpolationFilters="linearRGB">
        <feColorMatrix type="matrix" values={feColorMatrixValues(correctionMatrix(c.type, c.strength))} />
      </filter>
    </svg>
  );
}

/**
 * 料理写真の <img> の style.filter に渡す値。補正しないときは undefined。
 * 写真の <img> だけにかける(出典の文字・ボタンなどにはかけない)。元の写真は保存も変更もしない
 */
export function usePhotoFilter(): string | undefined {
  return useCorrection() ? `url(#${FILTER_ID})` : undefined;
}
