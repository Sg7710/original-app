import type { TravelMode } from "@/hooks/useAccount";

/**
 * 「どこまで行くか」= 移動手段 + 何分で行けるか。お店は、その時間に合わせた半径の円で探し、
 * Google の本当の移動時間(Routes API)で、時間を超える店を外す。
 */
export type TravelMinutes = 5 | 10 | 15 | 20 | 25 | 30;

export interface Reach {
  mode: TravelMode;
  minutes: TravelMinutes;
}

/** 移動手段ごとに選べる時間と、そのとき探す半径(m)。短い順。 */
export const REACH_OPTIONS: Record<TravelMode, { minutes: TravelMinutes; radiusM: number }[]> = {
  walk: [
    { minutes: 5, radiusM: 300 },
    { minutes: 10, radiusM: 600 },
    { minutes: 15, radiusM: 900 },
    { minutes: 20, radiusM: 1200 },
  ],
  bike: [
    { minutes: 5, radiusM: 1000 },
    { minutes: 10, radiusM: 2000 },
    { minutes: 15, radiusM: 3000 },
    { minutes: 20, radiusM: 4000 },
  ],
  car: [
    { minutes: 5, radiusM: 2000 },
    { minutes: 10, radiusM: 4000 },
    { minutes: 20, radiusM: 8000 },
    { minutes: 30, radiusM: 12000 },
  ],
};

export const DEFAULT_REACH: Reach = { mode: "walk", minutes: 10 };

export const TRAVEL_MODE_EMOJI: Record<TravelMode, string> = { walk: "🚶", bike: "🚲", car: "🚗" };
export const TRAVEL_MODE_LABEL: Record<TravelMode, string> = {
  walk: "徒歩",
  bike: "自転車",
  car: "車",
};

/**
 * その移動手段で選べる時間のうち、minutes にいちばん近いもの(同じだけ離れていたら短いほう)。
 * 移動手段を切り替えたとき(車に15分はない)や、古い保存データを読んだときに使う。
 */
export function closestMinutes(mode: TravelMode, minutes: number): TravelMinutes {
  let best = REACH_OPTIONS[mode][0].minutes;
  for (const o of REACH_OPTIONS[mode]) {
    if (Math.abs(o.minutes - minutes) < Math.abs(best - minutes)) best = o.minutes;
  }
  return best;
}

export function isValidReach(mode: unknown, minutes: unknown): boolean {
  return (
    (mode === "walk" || mode === "bike" || mode === "car") &&
    REACH_OPTIONS[mode].some((o) => o.minutes === minutes)
  );
}

export function radiusFor(reach: Reach): number {
  const option = REACH_OPTIONS[reach.mode].find((o) => o.minutes === reach.minutes);
  if (option) return option.radiusM;
  // 選択肢にない時間(デートの車25分など)は、同じ移動手段の速さから比例で出す
  const base = REACH_OPTIONS[reach.mode][0];
  return Math.round((base.radiusM / base.minutes) * reach.minutes);
}

/** 「もっとお店を見てみよう」で広げる次の時間(いちばん長ければ null)。 */
export function nextMinutes(reach: Reach): TravelMinutes | null {
  return REACH_OPTIONS[reach.mode].find((o) => o.minutes > reach.minutes)?.minutes ?? null;
}

/** 「🚶 10分」 */
export function reachLabel(reach: Reach): string {
  return `${TRAVEL_MODE_EMOJI[reach.mode]} ${reach.minutes}分`;
}

/** 「半径600m」「半径2km」 */
export function radiusText(radiusM: number): string {
  return radiusM < 1000 ? `${radiusM}m` : `${radiusM / 1000}km`;
}
