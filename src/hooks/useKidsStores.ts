"use client";

import { useRef } from "react";
import useSWR from "swr";
import type { Store } from "@/types/store";
import type { Coords } from "./useLocation";
import type { Reach } from "@/lib/meshi/reach";
import { fetchFamilyJudged } from "@/lib/meshi/deck-fetch";
import { kidsDeck } from "@/lib/meshi/family-deck";
import { FETCH_ONCE, type StoresStatus } from "./useStores";

const NO_STORES: Store[] = [];

/**
 * こどもモードの「さがす」の山: 家族・こどもの AI 判定(家族ボタンと共通・30分使い回し)から、
 * 子ども向きの店を kidsScore の高い順に。useStores と同じ形で返す。
 * 判定に失敗したときは status が "error" になり、failureMessage に理由が入る。
 * retry は覚えている結果を使わずに探し直す。coords か reach が null なら探さない。
 */
export function useKidsStores(coords: Coords | null, reach: Reach | null) {
  // 「もう一度さがす」のときだけ、覚えている結果を使わない
  const freshRef = useRef(false);
  const key = coords && reach ? ["kids", coords.lat, coords.lng, reach.mode, reach.minutes] : null;
  const { data, error, isLoading, mutate } = useSWR(
    key,
    async () => {
      const fresh = freshRef.current;
      freshRef.current = false;
      const result = await fetchFamilyJudged(coords!, reach!, fresh);
      if (result.emptyMessage) throw new Error(result.emptyMessage);
      return { stores: kidsDeck(result.stores) };
    },
    FETCH_ONCE,
  );

  const status: StoresStatus = !key
    ? "idle"
    : error
      ? "error"
      : isLoading || !data
        ? "loading"
        : "success";

  return {
    status,
    stores: data?.stores ?? NO_STORES,
    /** 判定に失敗したときの一言(通信エラーなどのときは null) */
    failureMessage:
      error instanceof Error && error.message.startsWith("判定に失敗") ? error.message : null,
    retry: () => {
      freshRef.current = true;
      void mutate();
    },
  };
}
