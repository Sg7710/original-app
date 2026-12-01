import { seedTravelMinutes } from "@/hooks/useTravelTime";
import type { GrillConditions } from "@/lib/meshi/grill";
import type { QuickPickId } from "@/lib/meshi/quick-picks";
import type { Reach } from "@/lib/meshi/reach";
import type { Store } from "@/types/store";

// Grill me・上のボタンのお店をサーバーに探してもらう(ブラウザだけで使う)。
// サーバーが出した本当の移動時間は、カードの表示用に覚えておく。

/**
 * Grill me の条件でお店を探す(/api/stores/grill)。範囲は自動では広げないので、
 * 広げるときは reach の時間を変えて呼び直す。
 */
export async function fetchGrillStores(
  coords: { lat: number; lng: number },
  conditions: GrillConditions,
  reach: Reach,
): Promise<{ stores: Store[]; reach: Reach }> {
  const res = await fetch("/api/stores/grill", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      lat: coords.lat,
      lng: coords.lng,
      mode: reach.mode,
      minutes: reach.minutes,
      types: conditions.types,
      keyword: conditions.keyword,
      mustHave: conditions.mustHave,
    }),
  });
  if (!res.ok) throw new Error(String(res.status));
  const data = (await res.json()) as { stores: Store[]; reach: Reach };
  seedTravelMinutes(coords, reach.mode, data.stores);
  return data;
}

/** ボタンの条件でお店を探す(/api/stores/quick-pick)。範囲は自動では広げない。 */
export async function fetchQuickPickStores(
  coords: { lat: number; lng: number },
  id: QuickPickId,
  reach: Reach,
): Promise<{ stores: Store[]; reach: Reach }> {
  const res = await fetch("/api/stores/quick-pick", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      lat: coords.lat,
      lng: coords.lng,
      mode: reach.mode,
      minutes: reach.minutes,
      id,
    }),
  });
  if (!res.ok) throw new Error(String(res.status));
  const data = (await res.json()) as { stores: Store[]; reach: Reach };
  seedTravelMinutes(coords, reach.mode, data.stores);
  return data;
}
