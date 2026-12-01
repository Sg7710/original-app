import type { Store } from "@/types/store";
import { straightDistance } from "@/lib/meshi/derived";
import type { Reach } from "@/lib/meshi/reach";
import { computeTravelMinutes } from "./routes";

/** Routes API に1回で渡すお店の数(/api/travel-times と同じ)。 */
const BATCH_SIZE = 25;

/** Google が道順を出せなかった店の、直線距離からの見積もり(道は直線の約1.3倍)。 */
const DETOUR_FACTOR = 1.3;
const METERS_PER_MINUTE = { walk: 80, bike: 250, car: 500 } as const;

/**
 * お店ごとに Google の本当の移動時間(Routes API)を出し、選んだ時間(reach.minutes)を超える店を外す。
 * 残った店には travelMinutes を入れる(カードの「徒歩約◯分」にそのまま使い、同じ計算を二重に払わない)。
 * Google が道順を出せなかった店は、直線距離からの見積もりで判断する。
 * 経路の計算が失敗したときは、外さずにそのまま返す(お店が1件も出ないよりよいため)。
 */
export async function filterByTravelTime(
  origin: { lat: number; lng: number },
  stores: Store[],
  reach: Reach,
): Promise<Store[]> {
  if (stores.length === 0) return stores;
  const batches: Store[][] = [];
  for (let i = 0; i < stores.length; i += BATCH_SIZE) {
    batches.push(stores.slice(i, i + BATCH_SIZE));
  }

  let minutesById: Map<string, number>;
  try {
    const results = await Promise.all(
      batches.map((batch) =>
        computeTravelMinutes(
          origin,
          batch.map((s) => s.placeId),
          reach.mode,
        ).then((byIndex) => [...byIndex].map(([i, m]) => [batch[i].placeId, m] as const)),
      ),
    );
    minutesById = new Map(results.flat());
  } catch (err) {
    console.error("[reach-filter] could not compute travel times, keeping all stores", err);
    return stores;
  }

  const kept: Store[] = [];
  for (const store of stores) {
    const minutes =
      minutesById.get(store.placeId) ??
      Math.max(
        1,
        Math.round(
          (straightDistance(origin, store) * DETOUR_FACTOR) / METERS_PER_MINUTE[reach.mode],
        ),
      );
    if (minutes <= reach.minutes) kept.push({ ...store, travelMinutes: minutes });
  }
  console.info(
    `[reach-filter] ${reach.mode} ${reach.minutes}min: ${kept.length}/${stores.length} within time`,
  );
  return kept;
}
