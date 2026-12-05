"use client";

import { useState } from "react";
import { savePhotoCorrection, useAccount, type PhotoCorrection } from "@/hooks/useAccount";
import { CVD_STRENGTHS, CVD_TYPES } from "@/lib/meshi/cvd-filter";
import { Furi } from "@/components/Furi";

/**
 * 見えにくい方モードの「写真の色補正」の設定(見えにくい方モードのときだけ出す)。
 * オン/オフ(初期はオフ)・色覚の種類・補正の強さ(初期は中)。選んだらすぐ保存して画面に当てる。
 * 補正は料理写真だけにかかる(@/components/PhotoColorFilter)。
 */
export function PhotoCorrectionSettings() {
  const { photoCorrection: pc } = useAccount().settings;
  const [error, setError] = useState(false);

  async function save(next: PhotoCorrection) {
    setError(false);
    try {
      await savePhotoCorrection(next);
    } catch {
      setError(true);
    }
  }

  return (
    <Furi>
      <div className="flex flex-col gap-3 border-t border-card-border pt-4">
        <div>
          <p className="text-xs font-bold text-text-primary">写真の色補正</p>
          <p className="text-xs text-text-secondary">
            料理写真の色を、色の見え方に合わせて見分けやすくします。写真だけにかかり、文字やボタンは変わりません。
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={pc.on}
          onClick={() => void save({ ...pc, on: !pc.on })}
          className="flex min-h-[3rem] items-center gap-3 rounded-[14px] border border-card-border px-3 text-left"
        >
          <span className="flex-1 text-sm font-bold text-text-primary">写真の色を補正する</span>
          <span aria-hidden className="text-xs font-bold text-text-primary">
            {pc.on ? "オン" : "オフ"}
          </span>
          <span
            aria-hidden
            className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 ${
              pc.on ? "justify-end bg-text-primary" : "justify-start bg-white ring-2 ring-inset ring-[#8f8878]"
            }`}
          >
            <span className={`rounded-full ${pc.on ? "h-5 w-5 bg-white" : "ml-0.5 h-4 w-4 bg-[#8f8878]"}`} />
          </span>
        </button>

        <div className="flex flex-col gap-2">
          <p id="cvd-type-label" className="text-xs font-bold text-text-primary">
            色覚の種類
          </p>
          <div role="radiogroup" aria-labelledby="cvd-type-label" className="grid grid-cols-2 gap-2">
            {CVD_TYPES.map((t) => {
              const selected = pc.type === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => void save({ ...pc, type: t.id })}
                  className={`flex min-h-[3.25rem] flex-col items-start justify-center rounded-2xl border px-3 py-1.5 text-left ${
                    selected
                      ? "border-text-primary bg-text-primary text-white"
                      : "border-card-border bg-app text-text-primary"
                  }`}
                >
                  <span className="text-sm font-bold">
                    {selected && <span aria-hidden>✓ </span>}
                    {t.label}
                  </span>
                  <span className={`text-xs ${selected ? "text-white" : "text-text-secondary"}`}>{t.note}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <p id="cvd-strength-label" className="text-xs font-bold text-text-primary">
            補正の強さ
          </p>
          <div
            role="radiogroup"
            aria-labelledby="cvd-strength-label"
            className="flex gap-1 rounded-full bg-tab-active p-1"
          >
            {CVD_STRENGTHS.map((s) => {
              const selected = pc.strength === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => void save({ ...pc, strength: s.id })}
                  className={`min-h-[2.75rem] flex-1 rounded-full text-sm font-bold text-text-primary ${
                    selected ? "border-2 border-text-primary bg-white" : ""
                  }`}
                >
                  {selected && <span aria-hidden>✓ </span>}
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>
        {!pc.on && (
          <p className="text-xs text-text-secondary">いまはオフです。オンにすると、えらんだ種類と強さで補正します。</p>
        )}
        {error && (
          <p role="alert" className="text-xs font-bold text-[#BF3A25]">
            保存できませんでした。もう一度お試しください。
          </p>
        )}
      </div>
    </Furi>
  );
}
