"use client";

import { useMemo, useRef, useState } from "react";
import type { Store } from "@/types/store";
import { StoreCard, type StoreCardHandle } from "./StoreCard";
import { useSeniorMode } from "@/hooks/useDisplayMode";
import { useSeniorWords } from "@/hooks/useDisplayMode";
import { Furi } from "@/components/Furi";

interface SwipeTabProps {
  stores: Store[];
  idx: number;
  isRelapse?: boolean;
  onAdvance: () => void;
  onLike: (placeId: string) => void;
  onPass: (placeId: string) => void;
  /** false: カードに時間の代わりに営業状況を出す(投票ページ用) */
  showTravelTime?: boolean;
  /** 一番上のカードの写真がめくられたとき */
  onPhotoFlip?: () => void;
  /** お店ごとのひとことタグ(ないときは出さない。投票ページなど) */
  oneLinersFor?: (store: Store) => { good: string[]; caution: string | null };
}

export function SwipeTab({
  stores,
  idx,
  isRelapse = false,
  onAdvance,
  onLike,
  onPass,
  showTravelTime = true,
  onPhotoFlip,
  oneLinersFor,
}: SwipeTabProps) {
  const w = useSeniorWords();
  // シニアモードでは「パス」を「見送る」と呼ぶ
  const senior = useSeniorMode();
  const topRef = useRef<StoreCardHandle>(null);
  const [announcement, setAnnouncement] = useState("");
  const stack = useMemo(() => stores.slice(idx, idx + 3), [stores, idx]);
  const total = stores.length;
  const current = Math.min(idx + 1, total);
  const topStore = stack[0];

  function handleCommit(direction: "like" | "pass") {
    if (!topStore) return;
    if (direction === "like") {
      onLike(topStore.placeId);
    } else {
      onPass(topStore.placeId);
    }
    setAnnouncement(
      direction === "like"
        ? `${topStore.name}を食べたいに追加しました`
        : w(`${topStore.name}をパスしました`),
    );
  }

  const liveRegion = (
    <div aria-live="polite" className="sr-only">
      {announcement}
    </div>
  );

  if (stack.length === 0) {
    return (
      <Furi>
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-8 text-center">
          {liveRegion}
          <p className="text-sm text-text-secondary">読み込み中…</p>
        </div>
      </Furi>
    );
  }

  return (
    <Furi>
      <div className="flex flex-1 flex-col px-5 pt-[16px]">
        {liveRegion}
        {/* カードを投げたとき、この枠の外まで切れずに飛んでいけるよう overflow は見せる */}
        <div className="relative flex-1">
          {stack.map((store, i) => (
            <StoreCard
              key={store.placeId}
              ref={i === 0 ? topRef : undefined}
              store={store}
              position={i}
              isRelapse={isRelapse}
              onCommit={handleCommit}
              onAdvance={onAdvance}
              showTravelTime={showTravelTime}
              onPhotoFlip={i === 0 ? onPhotoFlip : undefined}
              oneLiners={oneLinersFor?.(store)}
            />
          ))}
        </div>
        {/* 上下のすき間は文字の大きさで広げない(文字を大きくすると、そのぶん写真が小さくなるので詰める) */}
        <div className="flex items-center justify-center gap-4 py-[20px] [html[data-text-size]_&]:py-[12px]">
          <button
            type="button"
            aria-label={senior ? "見送る" : "パスする"}
            onClick={() => topRef.current?.commit("pass")}
            className="flex min-h-[min(3.875rem,64px)] flex-1 items-center justify-center gap-2 rounded-full border border-card-border bg-white text-base font-bold text-text-secondary shadow-card"
          >
            {senior ? "❌ 見送る" : "❌ パス"}
          </button>
          <button
            type="button"
            aria-label="食べたいリストに追加"
            onClick={() => topRef.current?.commit("like")}
            className="flex min-h-[min(3.875rem,64px)] flex-1 items-center justify-center gap-2 rounded-full bg-accent text-base font-bold text-text-primary shadow-card"
          >
            👍 食べたい
          </button>
        </div>
        <p className="pb-[16px] text-center font-mono text-xs text-text-tertiary [html[data-text-size]_&]:pb-[8px]">
          {current}/{total}
        </p>
      </div>
    </Furi>
  );
}
