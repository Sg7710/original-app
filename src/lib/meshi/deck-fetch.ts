import { seedTravelMinutes } from "@/hooks/useTravelTime";
import { MOVE_THRESHOLD_M } from "@/hooks/useLocation";
import { straightDistance } from "@/lib/meshi/derived";
import type { GrillConditions } from "@/lib/meshi/grill";
import type { QuickPickId } from "@/lib/meshi/quick-picks";
import type { Reach } from "@/lib/meshi/reach";
import type { Store } from "@/types/store";
import { familyDeck } from "@/lib/meshi/family-deck";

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
// v3: ひとことタグの材料(tagInput・cashOnly)を追加。v2 の結果にはないので捨てる
const PICK_CACHE_KEY = "meshi:quickPick:v3";
const PICK_CACHE_TTL_MS = 30 * 60 * 1000;

interface PickCacheEntry {
  lat: number;
  lng: number;
  savedAt: number;
  result: { stores: Store[]; reach: Reach; emptyMessage?: string };
}

function pickCacheKey(id: QuickPickId | "familyJudge", reach: Reach) {
  return `${id}:${reach.mode}:${reach.minutes}`;
}

function readPickCache(): Record<string, PickCacheEntry> {
  try {
    return JSON.parse(window.sessionStorage.getItem(PICK_CACHE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function findPickCache(
  coords: { lat: number; lng: number },
  id: QuickPickId | "familyJudge",
  reach: Reach,
) {
  const hit = readPickCache()[pickCacheKey(id, reach)];
  if (!hit || Date.now() - hit.savedAt > PICK_CACHE_TTL_MS) return null;
  if (straightDistance(hit, coords) >= MOVE_THRESHOLD_M) return null;
  // 0件・地域が分からなかった結果は使わない(念のため。保存するときにも除いている)
  if (hit.result.stores.length === 0 || hit.result.emptyMessage) return null;
  return hit.result;
}

function savePickCache(
  coords: { lat: number; lng: number },
  id: QuickPickId | "familyJudge",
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

/**
 * 家族・こどもの判定つきのお店(/api/stores/family)。家族ボタンとこどもモードで同じ結果を使う
 * (AI の判定は1回)。30分・ほぼ同じ場所・同じ範囲なら、覚えている結果を使い回す。
 * どの店を出すかは呼ぶ側で決める(@/lib/meshi/family-deck の familyDeck・kidsDeck)。
 * 判定に失敗したときは stores が空で、emptyMessage に「判定に失敗しました」が入る(覚えない)。
 */
export async function fetchFamilyJudged(
  coords: { lat: number; lng: number },
  reach: Reach,
  fresh = false,
): Promise<{ stores: Store[]; reach: Reach; emptyMessage?: string }> {
  const cached = fresh ? null : findPickCache(coords, "familyJudge", reach);
  if (cached) {
    seedTravelMinutes(coords, cached.reach.mode, cached.stores);
    return cached;
  }
  const res = await fetch("/api/stores/family", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lat: coords.lat, lng: coords.lng, mode: reach.mode, minutes: reach.minutes }),
  });
  if (!res.ok) throw new Error(String(res.status));
  const data = (await res.json()) as { stores: Store[]; reach: Reach; emptyMessage?: string };
  seedTravelMinutes(coords, reach.mode, data.stores);
  if (data.stores.length > 0 && !data.emptyMessage) {
    savePickCache(coords, "familyJudge", reach, data);
  }
  return data;
}

export async function fetchQuickPickStores(
  coords: { lat: number; lng: number },
  id: QuickPickId,
  reach: Reach,
  /** true なら覚えている結果を使わずに、必ずサーバーに聞く(「もう一度探す」) */
  fresh = false,
  /** こどもモード: どのボタンでも、お酒がメインの店を出さない */
  kids = false,
): Promise<{ stores: Store[]; reach: Reach; emptyMessage?: string }> {
  if (id === "family") {
    const judged = await fetchFamilyJudged(coords, reach, fresh);
    return { ...judged, stores: familyDeck(judged.stores) };
  }
  // こどもモードの結果は、ふつうの結果と分けて覚える
  const cacheId = (kids ? `${id}:kids` : id) as QuickPickId;
  const reuse = REUSED_PICKS.includes(id);
  const cached = reuse && !fresh ? findPickCache(coords, cacheId, reach) : null;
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
      kids,
    }),
  });
  if (!res.ok) throw new Error(String(res.status));
  const data = (await res.json()) as { stores: Store[]; reach: Reach; emptyMessage?: string };
  seedTravelMinutes(coords, reach.mode, data.stores);
  // 0件・地域が分からなかった結果は覚えない(もう一度押したときに、ちゃんと探し直すため)
  if (reuse && data.stores.length > 0 && !data.emptyMessage) savePickCache(coords, cacheId, reach, data);
  return data;
}
