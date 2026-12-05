"use client";

import { useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { isAuthBypassed } from "@/lib/meshi/dev-mode";
import type { DeckKind } from "@/lib/meshi/open-status";
import { DEFAULT_QUICK_PICKS, QUICK_PICK_IDS, type QuickPickId } from "@/lib/meshi/quick-picks";
import { closestMinutes, DEFAULT_REACH, type TravelMinutes } from "@/lib/meshi/reach";
import {
  DISPLAY_MODE_IDS,
  TEXT_SIZE_IDS,
  type DisplayMode,
  type TextSize,
} from "@/lib/meshi/display";
import {
  CVD_STRENGTHS,
  CVD_TYPES,
  type CvdStrength,
  type CvdType,
} from "@/lib/meshi/cvd-filter";

export type MaxPriceTier = 1 | 2 | 3 | null;
/** お店まで何で行くか。探す範囲(travelMinutes と合わせて)と、カードの「◯分」に使う。 */
export type TravelMode = "walk" | "bike" | "car";

export interface SearchSettings {
  /** 何分で行けるお店を探すか(選べる時間は移動手段ごと、@/lib/meshi/reach) */
  travelMinutes: TravelMinutes;
  /** Highest price band to show (see Store.priceTier); null = no limit. */
  maxPriceTier: MaxPriceTier;
  travelMode: TravelMode;
  /** スワイプに出すお店の種類(営業中・まもなく開店・まもなく閉店)。最低1つは true。 */
  deckKinds: Record<DeckKind, boolean>;
  /** スワイプ画面の上に出す「あるある」ボタン(モーニング・ランチなど)。並び順もこの順 */
  quickPicks: QuickPickId[];
  /** 見やすさのモード(シニア・見えにくい方など。@/lib/meshi/display) */
  displayMode: DisplayMode;
  /** 文字・ボタンの大きさ(アプリ全体) */
  textSize: TextSize;
  /** 見えにくい方モードの写真の色補正(@/lib/meshi/cvd-filter)。本人がオンにしたときだけかける */
  photoCorrection: PhotoCorrection;
}

export interface PhotoCorrection {
  on: boolean;
  type: CvdType;
  strength: CvdStrength;
}

export const DEFAULT_PHOTO_CORRECTION: PhotoCorrection = {
  on: false,
  type: "unknown",
  strength: "medium",
};

export interface Account {
  /** False until the saved settings have been read — don't search before then. */
  loaded: boolean;
  /** Name shown in the app: the user's own display name, else one derived from their login. */
  name: string;
  displayName: string | null;
  email: string | null;
  settings: SearchSettings;
}

export const DEFAULT_DECK_KINDS: Record<DeckKind, boolean> = {
  open: true,
  opensSoon: false,
  closesSoon: false,
};
export const DEFAULT_SETTINGS: SearchSettings = {
  travelMinutes: DEFAULT_REACH.minutes,
  maxPriceTier: null,
  travelMode: DEFAULT_REACH.mode,
  deckKinds: DEFAULT_DECK_KINDS,
  quickPicks: DEFAULT_QUICK_PICKS,
  displayMode: "standard",
  textSize: "standard",
  photoCorrection: DEFAULT_PHOTO_CORRECTION,
};
const TRAVEL_MODES: TravelMode[] = ["walk", "bike", "car"];
const LOCAL_KEY = "meshi:account";

const INITIAL: Account = {
  loaded: false,
  name: "ゲスト",
  displayName: null,
  email: null,
  settings: DEFAULT_SETTINGS,
};

let cache: Account = INITIAL;
let fallbackName = "ゲスト";
/** No Supabase user (dev login bypass): persist to localStorage instead. */
let useLocal = false;
let loading = false;
const listeners = new Set<() => void>();

function emit(next: Account) {
  cache = next;
  listeners.forEach((l) => l());
}

function parseSettings(raw: unknown): SearchSettings {
  const s = (raw ?? {}) as Partial<SearchSettings>;
  const travelMode = TRAVEL_MODES.includes(s.travelMode as TravelMode)
    ? (s.travelMode as TravelMode)
    : DEFAULT_REACH.mode;
  return {
    // 古い保存データ(km で選んでいたころ)は時間がないので、初めの10分にする
    travelMinutes: closestMinutes(
      travelMode,
      typeof s.travelMinutes === "number" ? s.travelMinutes : DEFAULT_REACH.minutes,
    ),
    maxPriceTier: [1, 2, 3].includes(s.maxPriceTier as number)
      ? (s.maxPriceTier as MaxPriceTier)
      : null,
    travelMode,
    deckKinds: parseDeckKinds(s.deckKinds),
    // まだ選んだことがない(古い保存データ)なら初めのボタン。全部オフ(空)はそのまま
    quickPicks: Array.isArray(s.quickPicks)
      ? QUICK_PICK_IDS.filter((id) => (s.quickPicks as unknown[]).includes(id))
      : DEFAULT_QUICK_PICKS,
    displayMode: DISPLAY_MODE_IDS.includes(s.displayMode as DisplayMode)
      ? (s.displayMode as DisplayMode)
      : "standard",
    textSize: TEXT_SIZE_IDS.includes(s.textSize as TextSize)
      ? (s.textSize as TextSize)
      : "standard",
    photoCorrection: parsePhotoCorrection(s.photoCorrection),
  };
}

function parsePhotoCorrection(raw: unknown): PhotoCorrection {
  const p = (raw ?? {}) as Partial<Record<keyof PhotoCorrection, unknown>>;
  return {
    on: p.on === true,
    type: CVD_TYPES.some((t) => t.id === p.type) ? (p.type as CvdType) : DEFAULT_PHOTO_CORRECTION.type,
    strength: CVD_STRENGTHS.some((t) => t.id === p.strength)
      ? (p.strength as CvdStrength)
      : DEFAULT_PHOTO_CORRECTION.strength,
  };
}

function parseDeckKinds(raw: unknown): Record<DeckKind, boolean> {
  const k = (raw ?? {}) as Partial<Record<DeckKind, unknown>>;
  const kinds = {
    open: k.open === true,
    opensSoon: k.opensSoon === true,
    closesSoon: k.closesSoon === true,
  };
  // まだ選んだことがない(古い保存データ)か、全部外れていたら初期の「営業中だけ」
  return kinds.open || kinds.opensSoon || kinds.closesSoon ? kinds : DEFAULT_DECK_KINDS;
}

function withName(a: Omit<Account, "name">): Account {
  return { ...a, name: a.displayName?.trim() || fallbackName };
}

async function load() {
  if (loading) return;
  loading = true;

  if (!isAuthBypassed()) {
    const { data } = await createClient().auth.getUser();
    const user = data.user;
    if (user) {
      const meta = (user.user_metadata ?? {}) as {
        display_name?: string;
        full_name?: string;
        name?: string;
        meshi_settings?: unknown;
      };
      fallbackName = meta.full_name || meta.name || user.email?.split("@")[0] || "ユーザー";
      emit(
        withName({
          loaded: true,
          displayName: meta.display_name ?? null,
          email: user.email ?? null,
          settings: parseSettings(meta.meshi_settings),
        }),
      );
      return;
    }
  }

  useLocal = true;
  let saved: { displayName?: string | null; settings?: unknown } = {};
  try {
    saved = JSON.parse(window.localStorage.getItem(LOCAL_KEY) ?? "{}");
  } catch {
    // unreadable — fall back to defaults
  }
  emit(
    withName({
      loaded: true,
      displayName: saved.displayName ?? null,
      email: null,
      settings: parseSettings(saved.settings),
    }),
  );
}

async function persist(next: Account) {
  if (useLocal) {
    try {
      window.localStorage.setItem(
        LOCAL_KEY,
        JSON.stringify({ displayName: next.displayName, settings: next.settings }),
      );
    } catch {
      // storage unavailable — the change just won't survive a reload
    }
    return;
  }
  // `display_name` is our own key: Supabase refreshes full_name/name from
  // Google on each sign-in, which would overwrite a user-chosen name.
  const { error } = await createClient().auth.updateUser({
    data: { display_name: next.displayName, meshi_settings: next.settings },
  });
  if (error) throw error;
}

/** Updates the screen immediately, then saves (to the account, or this device in dev). */
export async function saveSettings(settings: SearchSettings) {
  const next = { ...cache, settings };
  emit(next);
  await persist(next);
}

/** スワイプ画面の上に出すボタンをすぐ保存する(探し直しは要らない)。 */
export async function saveQuickPicks(quickPicks: QuickPickId[]) {
  await saveSettings({ ...cache.settings, quickPicks });
}

/** 見やすさの設定(モードと文字・ボタンの大きさ)を保存する。 */
export async function saveDisplaySettings(display: {
  displayMode: DisplayMode;
  textSize: TextSize;
}) {
  await saveSettings({ ...cache.settings, ...display });
}

/** 写真の色補正の設定を保存する(すぐ画面に反映)。 */
export async function savePhotoCorrection(photoCorrection: PhotoCorrection) {
  await saveSettings({ ...cache.settings, photoCorrection });
}

export async function saveDisplayName(displayName: string) {
  const next = withName({ ...cache, displayName: displayName.trim() || null });
  emit(next);
  await persist(next);
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  void load();
  return () => listeners.delete(callback);
}

/** The signed-in user's name, email and swipe settings, shared app-wide. */
export function useAccount(): Account {
  return useSyncExternalStore(
    subscribe,
    () => cache,
    () => INITIAL,
  );
}
