import { notFound } from "next/navigation";
import {
  correctionMatrix,
  CVD_STRENGTHS,
  CVD_TYPES,
  feColorMatrixValues,
} from "@/lib/meshi/cvd-filter";

/**
 * 開発用: 写真の色補正の「補正前」と「補正後」を並べて見比べるページ(/dev/photo-correction)。
 * Chrome の色覚シミュレーション(DevTools > Rendering > Emulate vision deficiencies)で、
 * 補正後のほうが赤と緑の差が見分けやすいかを確かめる。本番では出さない。
 * 写真は Google の写真を使わず、料理の色に近い色の見本(トマトの赤・レタスの緑など)を描いて使う。
 */

// 左: トマトの赤 / 右: レタスの緑 / 下: にんじん・焼いた肉・熟れた実と青い実
const SAMPLE = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160">
<rect width="240" height="160" fill="#f3efe6"/>
<circle cx="60" cy="55" r="40" fill="#d93a2b"/>
<circle cx="180" cy="55" r="40" fill="#5da130"/>
<rect x="10" y="110" width="50" height="40" fill="#ec7a1c"/>
<rect x="66" y="110" width="50" height="40" fill="#7a4a2a"/>
<rect x="122" y="110" width="50" height="40" fill="#c0392b"/>
<rect x="178" y="110" width="50" height="40" fill="#7fae2e"/>
</svg>`)}`;

export default function PhotoCorrectionTestPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  const combos = CVD_TYPES.flatMap((t) => CVD_STRENGTHS.map((s) => ({ type: t, strength: s })));
  return (
    <main className="mx-auto max-w-[640px] bg-white p-4 text-text-primary">
      <h1 className="text-lg font-bold">写真の色補正の確かめ</h1>
      <p className="text-sm">左が補正前、右が補正後。上の左がトマトの赤、右がレタスの緑。</p>
      <svg aria-hidden width="0" height="0" style={{ position: "absolute" }}>
        {combos.map(({ type, strength }) => (
          <filter key={`${type.id}-${strength.id}`} id={`f-${type.id}-${strength.id}`} colorInterpolationFilters="linearRGB">
            <feColorMatrix type="matrix" values={feColorMatrixValues(correctionMatrix(type.id, strength.id))} />
          </filter>
        ))}
      </svg>
      {combos.map(({ type, strength }) => (
        <section key={`${type.id}-${strength.id}`} className="mt-4">
          <h2 className="text-sm font-bold">
            {type.label}（{type.note}）・強さ {strength.label}
          </h2>
          <div className="flex gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={SAMPLE} alt="補正前" width={240} height={160} data-combo={`${type.id}-${strength.id}`} data-side="before" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={SAMPLE}
              alt="補正後"
              width={240}
              height={160}
              data-combo={`${type.id}-${strength.id}`}
              data-side="after"
              style={{ filter: `url(#f-${type.id}-${strength.id})` }}
            />
          </div>
        </section>
      ))}
    </main>
  );
}
