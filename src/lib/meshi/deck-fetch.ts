import { seedTravelMinutes } from "@/hooks/useTravelTime";
import { MOVE_THRESHOLD_M } from "@/hooks/useLocation";
import { straightDistance } from "@/lib/meshi/derived";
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
/**
 * 呼ぶたびにお金のかかるボタン(地元: 名物の数だけ、チェーン店: キーワードの数だけ Text Search を呼ぶ)は、結果をこのタブの中だけ
 * (sessionStorage)30分覚えておき、ほぼ同じ場所・同じ範囲でもう一度押したら使い回す。
 * Google の規約上お店の情報は長く保存できないので、タブを閉じたら消える sessionStorage にしている
 * (いつものスワイプの検索結果と同じ考え方)。
 */
const REUSED_PICKS: QuickPickId[] = ["local", "chain"];
// v2: v1 は0件・地域が分からなかった結果も覚えていて、押しても探し直さなかったので捨てる
const PICK_CACHE_KEY = "meshi:quickPick:v2";
const PICK_CACHE_TTL_MS = 30 * 60 * 1000;

interface PickCacheEntry {
  lat: number;
  lng: number;
  savedAt: number;
  result: { stores: Store[]; reach: Reach; emptyMessage?: string };
}

function pickCacheKey(id: QuickPickId, reach: Reach) {
  return `${id}:${reach.mode}:${reach.minutes}`;
}

function readPickCache(): Record<string, PickCacheEntry> {
  try {
    return JSON.parse(window.sessionStorage.getItem(PICK_CACHE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function findPickCache(coords: { lat: number; lng: number }, id: QuickPickId, reach: Reach) {
  const hit = readPickCache()[pickCacheKey(id, reach)];
  if (!hit || Date.now() - hit.savedAt > PICK_CACHE_TTL_MS) return null;
  if (straightDistance(hit, coords) >= MOVE_THRESHOLD_M) return null;
  // 0件・地域が分からなかった結果は使わない(念のため。保存するときにも除いている)
  if (hit.result.stores.length === 0 || hit.result.emptyMessage) return null;
  return hit.result;
}

function savePickCache(
  coords: { lat: number; lng: number },
  id: QuickPickId,
  reach: Reach,
  result: { stores: Store[]; reach: Reach; emptyMessage?: string },
) {
  const now = Date.now();
  const cache = readPickCache();
  for (const key of Object.keys(cache)) {
    if (now - cache[key].savedAt > PICK_CACHE_TTL_MS) delete cache[key];
  }
  cache[pickCacheKey(id, reach)] = { lat: coords.lat, lng: coords.lng, savedAt: now, result };
  try {
    window.sessionStorage.setItem(PICK_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // 保存できなくても次回また探すだけ
  }
}

export async function fetchQuickPickStores(
  coords: { lat: number; lng: number },
  id: QuickPickId,
  reach: Reach,
  /** true なら覚えている結果を使わずに、必ずサーバーに聞く(「もう一度探す」) */
  fresh = false,
): Promise<{ stores: Store[]; reach: Reach; emptyMessage?: string }> {
  const reuse = REUSED_PICKS.includes(id);
  const cached = reuse && !fresh ? findPickCache(coords, id, reach) : null;
  if (cached) {
    seedTravelMinutes(coords, cached.reach.mode, cached.stores);
    return cached;
  }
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
  const data = (await res.json()) as { stores: Store[]; reach: Reach; emptyMessage?: string };
  seedTravelMinutes(coords, reach.mode, data.stores);
  // 0件・地域が分からなかった結果は覚えない(もう一度押したときに、ちゃんと探し直すため)
  if (reuse && data.stores.length > 0 && !data.emptyMessage) savePickCache(coords, id, reach, data);
  return data;
}
