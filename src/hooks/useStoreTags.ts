"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { Store, StoreTags } from "@/types/store";

/**
 * お店のひとことタグを、カードを出したあとに裏で取る(/api/stores/tags)。
 * - これから見るカードの順に、10軒ずつに分けて同時に頼む(最初の10軒がいちばん早く付く)
 * - 作ったタグはお店ごとにこのタブの中(sessionStorage)に30分覚え、同じお店は頼み直さない
 *   (範囲を広げた・ボタンを押した・モードを変えたときも使い回せる)
 * - AI が失敗した(5秒の時間切れなど)お店は、少し待って1回だけ頼み直す。それでもだめなら、
 *   このタブを開いている間は頼み直さない(カードは「現金のみ」だけ出す)
 * - 材料(口コミ・説明)がないお店は頼まない
 */

const CACHE_KEY = "meshi:storeTags:v1";
const TTL_MS = 30 * 60 * 1000;
/** 1回で頼むお店の数(多いと AI が5秒で答えられない) */
const CHUNK = 10;
/** 1つの山で頼むお店の数の上限(これから見る順に。料金・AI の回数のため) */
const MAX_PER_DECK = 40;

interface Entry {
  savedAt: number;
  tags: StoreTags;
}

let cache: Record<string, Entry> | null = null;
/** 失敗したあと頼み直すまでの時間 */
const RETRY_DELAY_MS = 3_000;
/** 頼み直す回数 */
const MAX_RETRIES = 1;

/** AI が失敗した回数(覚えない)。MAX_RETRIES を超えたお店は頼み直さない */
const failures = new Map<string, number>();
/** 頼み直してよくなる時刻 */
const retryAt = new Map<string, number>();
const inflight = new Set<string>();
let version = 0;
const listeners = new Set<() => void>();

function load(): Record<string, Entry> {
  if (cache) return cache;
  try {
    cache = JSON.parse(window.sessionStorage.getItem(CACHE_KEY) ?? "{}");
  } catch {
    cache = {};
  }
  const now = Date.now();
  for (const [id, e] of Object.entries(cache!)) if (now - e.savedAt > TTL_MS) delete cache![id];
  return cache!;
}

function save() {
  try {
    window.sessionStorage.setItem(CACHE_KEY, JSON.stringify(cache ?? {}));
  } catch {
    // 保存できなくても、次にまた頼むだけ
  }
}

function emit() {
  version++;
  listeners.forEach((l) => l());
}

/** 覚えているタグ。まだない・失敗したお店は null。 */
export function cachedStoreTags(placeId: string): StoreTags | null {
  const e = load()[placeId];
  return e && Date.now() - e.savedAt <= TTL_MS ? e.tags : null;
}

async function requestChunk(stores: Store[], coords: { lat: number; lng: number } | null) {
  stores.forEach((s) => inflight.add(s.placeId));
  try {
    const res = await fetch("/api/stores/tags", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
        stores: stores.map((s) => ({ placeId: s.placeId, name: s.name, tagInput: s.tagInput })),
      }),
    });
    const data = res.ok
      ? ((await res.json()) as { tags: Record<string, StoreTags>; failed?: boolean })
      : { tags: {}, failed: true };
    const c = load();
    const now = Date.now();
    for (const s of stores) {
      const tags = data.tags[s.placeId];
      if (tags) c[s.placeId] = { savedAt: now, tags };
      else markFailed(s.placeId);
    }
    save();
  } catch {
    stores.forEach((s) => markFailed(s.placeId));
  } finally {
    stores.forEach((s) => inflight.delete(s.placeId));
    emit();
  }
}

function markFailed(placeId: string) {
  const count = (failures.get(placeId) ?? 0) + 1;
  failures.set(placeId, count);
  if (count <= MAX_RETRIES) retryAt.set(placeId, Date.now() + RETRY_DELAY_MS);
}

/** 今頼んでよいお店か(覚えていない・頼んでいない・失敗しすぎていない・待ち時間が過ぎた) */
function canRequest(store: Store): boolean {
  if (!store.tagInput || cachedStoreTags(store.placeId) || inflight.has(store.placeId)) return false;
  const count = failures.get(store.placeId) ?? 0;
  if (count > MAX_RETRIES) return false;
  return count === 0 || Date.now() >= (retryAt.get(store.placeId) ?? 0);
}

/**
 * stores(これから見る順)のひとことタグを裏で頼み、placeId → タグ を返す。
 * enabled が false(こどもモードなど)なら頼まない。タグがまだのお店は入らない。
 */
export function useStoreTags(
  stores: Store[],
  coords: { lat: number; lng: number } | null,
  enabled: boolean,
): (placeId: string) => StoreTags | null {
  const tick = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
    () => 0,
  );

  useEffect(() => {
    if (!enabled) return;
    const pending = stores.filter(canRequest).slice(0, MAX_PER_DECK);
    for (let i = 0; i < pending.length; i += CHUNK) {
      void requestChunk(pending.slice(i, i + CHUNK), coords);
    }
    // 失敗して頼み直し待ちのお店があれば、待ち時間が過ぎたころにもう一度見る
    const waiting = stores.some(
      (s) => (failures.get(s.placeId) ?? 0) === 1 && !cachedStoreTags(s.placeId),
    );
    if (!waiting) return;
    const timer = window.setTimeout(() => emit(), RETRY_DELAY_MS + 100);
    return () => window.clearTimeout(timer);
  }, [stores, coords, enabled, tick]);

  return cachedStoreTags;
}
