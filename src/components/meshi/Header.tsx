"use client";

import type { LocationStatus } from "@/hooks/useLocation";
import type { MaxPriceTier } from "@/hooks/useAccount";
import { priceLimitLabel, SlidersIcon } from "./SearchConditions";
import { reachLabel, type Reach } from "@/lib/meshi/reach";
import { Furi } from "@/components/Furi";

interface HeaderProps {
  locationStatus: LocationStatus;
  /** The radius actually being searched (may be widened just for this session). */
  /** 探している「移動手段＋何分」 */
  reach: Reach;
  maxPriceTier: MaxPriceTier;
  onOpenConditions: () => void;
}

/**
 * 現在地の状態の印。色だけで見分けなくてよいように、形(✓・！・…)も変える。
 * 色はカラーユニバーサルデザイン推奨配色セット ver.4(緑 #03AF7A・オレンジ #F6AA00)。
 * 赤は文字にも使う濃い赤(#BF3A25)のまま
 */
const STATUS_ICON: Record<LocationStatus, { mark: string; className: string }> = {
  idle: { mark: "…", className: "bg-text-tertiary text-white" },
  requesting: { mark: "…", className: "bg-[#F6AA00] text-text-primary" },
  granted: { mark: "✓", className: "bg-[#03AF7A] text-text-primary" },
  denied: { mark: "!", className: "bg-[#BF3A25] text-white" },
  error: { mark: "!", className: "bg-[#BF3A25] text-white" },
};

const STATUS_LABEL: Record<LocationStatus, string> = {
  idle: "現在地を準備しています",
  requesting: "現在地を取得しています…",
  granted: "現在地を取得しました",
  denied: "現在地の許可が必要です",
  error: "現在地を取得できませんでした",
};

export function Header({ locationStatus, reach, maxPriceTier, onOpenConditions }: HeaderProps) {
  const conditions = `${reachLabel(reach)} · ${priceLimitLabel(maxPriceTier)}`;
  return (
    // 狭い画面・大きい文字で1行に入らないときは、「…」で切らずに現在地の表示を下の行へ回す
    <Furi>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-5 pt-[20px]">
        <button
          type="button"
          onClick={onOpenConditions}
          aria-label={`探す条件を変える（いまは ${conditions}）`}
          className="flex min-h-[min(2.75rem,48px)] max-w-full items-center gap-1.5 rounded-full border border-card-border bg-white px-3.5 text-xs font-bold text-text-primary shadow-[0_2px_8px_rgba(26,24,19,0.06)]"
        >
          <SlidersIcon />
          <span className="font-mono">{conditions}</span>
        </button>
        {/* 見えにくい方モードでは、取れたあとの「現在地を取得しました」は出さない(写真の場所を空けるため)。
            取れないとき・取っている途中は出す */}
        <p
          className={`flex min-w-0 items-center gap-1.5 text-xs font-bold text-text-secondary ${locationStatus === "granted" ? "lv-hide" : ""}`}
        >
          <span
            aria-hidden
            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[0.625rem] font-black leading-none ${STATUS_ICON[locationStatus].className}`}
          >
            {STATUS_ICON[locationStatus].mark}
          </span>
          <span>{STATUS_LABEL[locationStatus]}</span>
        </p>
      </div>
    </Furi>
  );
}
