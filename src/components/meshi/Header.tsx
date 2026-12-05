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

const STATUS_DOT: Record<LocationStatus, string> = {
  idle: "bg-text-tertiary",
  requesting: "bg-[#C8811A]",
  granted: "bg-[#2E9E63]",
  denied: "bg-[#BF3A25]",
  error: "bg-[#BF3A25]",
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
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-5 pt-5">
        <button
          type="button"
          onClick={onOpenConditions}
          aria-label={`探す条件を変える（いまは ${conditions}）`}
          className="flex min-h-11 max-w-full items-center gap-1.5 rounded-full border border-card-border bg-white px-3.5 text-xs font-bold text-text-primary shadow-[0_2px_8px_rgba(26,24,19,0.06)]"
        >
          <SlidersIcon />
          <span className="font-mono">{conditions}</span>
        </button>
        <p className="flex min-w-0 items-center gap-1.5 text-xs font-bold text-text-secondary">
          <span className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[locationStatus]}`} />
          <span>{STATUS_LABEL[locationStatus]}</span>
        </p>
      </div>
    </Furi>
  );
}
