"use client";

import { useState } from "react";
import { saveDisplaySettings, useAccount } from "@/hooks/useAccount";
import {
  DISPLAY_MODES,
  displayModeNote,
  modeAfterTextSizeChange,
  TEXT_SIZES,
  type DisplayMode,
  type TextSize,
} from "@/lib/meshi/display";
import { Furi } from "@/components/Furi";
import { PhotoCorrectionSettings } from "./PhotoCorrectionSettings";
import { SpeechGuide } from "./SpeechGuide";

/**
 * 設定画面の「見やすさ・使いやすさ」。モード(ふつう・シニア・見えにくい方・こども)を選ぶと
 * 文字・ボタンの大きさがまとめて変わり、そのあと大きさだけ変えることもできる。
 * 選んだらすぐ保存して、画面に当てる(探し直しは要らない)。
 */
export function DisplaySettings() {
  const { settings } = useAccount();
  const [error, setError] = useState(false);

  async function save(next: { displayMode: DisplayMode; textSize: TextSize }) {
    setError(false);
    try {
      await saveDisplaySettings(next);
    } catch {
      setError(true);
    }
  }

  return (
    <Furi>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <div>
            <p id="display-mode-label" className="text-xs font-bold text-text-primary">
              モード
            </p>
            <p className="mt-0.5 text-xs text-text-tertiary">
              {settings.displayMode === "custom"
                ? "いまは自分で調整しています。選ぶと、下の設定がまとめて変わります"
                : "選ぶと、下の設定がまとめて変わります"}
            </p>
          </div>
          <div
            role="radiogroup"
            aria-labelledby="display-mode-label"
            className="grid grid-cols-2 gap-2"
          >
            {DISPLAY_MODES.map((mode) => {
              const selected = settings.displayMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={!mode.available}
                  onClick={() => void save({ displayMode: mode.id, textSize: mode.textSize })}
                  className={`flex min-h-[3.5rem] flex-col items-start justify-center rounded-2xl border px-3 py-2 text-left ${
                    selected
                      ? "border-text-primary bg-text-primary text-white"
                      : "border-card-border bg-app text-text-primary"
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  <span className="text-sm font-bold">{mode.label}</span>
                  <span className={`text-xs ${selected ? "text-[#d9d2c9]" : "text-text-secondary"}`}>
                    {displayModeNote(mode, selected ? settings.textSize : null)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
  
        <div className="flex flex-col gap-2">
          <p id="text-size-label" className="text-xs font-bold text-text-primary">
            文字・ボタンの大きさ
          </p>
          <div
            role="radiogroup"
            aria-labelledby="text-size-label"
            className="flex gap-1 rounded-full bg-tab-active p-1"
          >
            {TEXT_SIZES.map((size, i) => {
              const selected = settings.textSize === size.id;
              return (
                <button
                  key={size.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  // 選んでいるモードの大きさと合わなくなったら、モードの選択を外す
                  onClick={() =>
                    void save({
                      displayMode: modeAfterTextSizeChange(settings.displayMode, size.id),
                      textSize: size.id,
                    })
                  }
                  // 「標準・大・特大」の文字そのものも、少しずつ大きくして違いが分かるようにする
                  className={`min-h-[2.75rem] flex-1 rounded-full font-bold text-text-primary ${
                    ["text-[0.8125rem]", "text-base", "text-[1.1875rem]"][i]
                  } ${selected ? "bg-white shadow-sm" : ""}`}
                >
                  {size.label}
                </button>
              );
            })}
          </div>
          <p className="rounded-2xl border border-dashed border-[#d6cfc5] px-3 py-2 text-sm text-text-secondary">
            <span className="font-bold text-text-primary">見本：</span>徒歩10分・営業中・〜¥1,000
          </p>
        </div>
        {/* 見えにくい方モードのときだけ: 料理写真の色補正 */}
        {settings.displayMode === "lowVision" && <PhotoCorrectionSettings />}
        {/* 見えにくい方モードのときだけ: スマホの読み上げ機能の使い方 */}
        {settings.displayMode === "lowVision" && <SpeechGuide />}
        {error && (
          <p role="alert" className="text-xs font-bold text-[#BF3A25]">
            保存できませんでした。もう一度お試しください。
          </p>
        )}
      </div>
    </Furi>
  );
}
