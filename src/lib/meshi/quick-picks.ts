/**
 * スワイプ画面の上に並べる「あるある」ボタン(モーニング・ランチなど)。
 * 設定で表示するボタンを選び、押すとその条件のお店だけのスワイプになる。
 * ボタンはここに1つずつ足していく。
 */

export type QuickPickId = "morning" | "lunch";

export interface QuickPick {
  id: QuickPickId;
  label: string;
  emoji: string;
  /** Google マップの検索窓と同じように言葉でも探す(案④) */
  keyword: string;
  /** Google の「◯◯あり」の項目(案②)。false の店は外し、true の店を先に並べる */
  servesField: "servesBreakfast" | "servesLunch";
  /** ボタンを押せる時間(日本時間、0時からの分) */
  usableFrom: number;
  usableUntil: number;
  /**
   * 営業時間での確かめ方(案①、日本時間、0時からの分)。
   * opensBy: until までに開店する営業時間がある(モーニング)
   * overlaps: from〜until のどこかで開いている営業時間がある(ランチ)
   */
  hours: { kind: "opensBy"; until: number } | { kind: "overlaps"; from: number; until: number };
}

const h = (hour: number, minute = 0) => hour * 60 + minute;

export const QUICK_PICKS: Record<QuickPickId, QuickPick> = {
  morning: {
    id: "morning",
    label: "モーニング",
    emoji: "☕",
    keyword: "モーニング",
    servesField: "servesBreakfast",
    usableFrom: h(5),
    usableUntil: h(10, 30),
    hours: { kind: "opensBy", until: h(10, 30) },
  },
  lunch: {
    id: "lunch",
    label: "ランチ",
    emoji: "🍱",
    keyword: "ランチ",
    servesField: "servesLunch",
    // 11時の開店前から探せるように、30分前から押せる
    usableFrom: h(10, 30),
    usableUntil: h(14),
    hours: { kind: "overlaps", from: h(11), until: h(14) },
  },
};

export const QUICK_PICK_IDS = Object.keys(QUICK_PICKS) as QuickPickId[];
/** 設定でまだ選んだことがないときに出すボタン */
export const DEFAULT_QUICK_PICKS: QuickPickId[] = ["morning", "lunch"];

/** 日本時間の曜日(0 = 日曜)と、0時からの分。サーバーが海外にあっても日本時間で考える。 */
export function jstClock(now: number = Date.now()): { day: number; minutes: number } {
  const d = new Date(now + 9 * 60 * 60 * 1000);
  return { day: d.getUTCDay(), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

export function isQuickPickUsable(pick: QuickPick, now: number = Date.now()): boolean {
  const { minutes } = jstClock(now);
  return minutes >= pick.usableFrom && minutes < pick.usableUntil;
}

/** 「5:00〜10:30」のような表示。 */
export function clockLabel(minutes: number): string {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}

export function usableLabel(pick: QuickPick): string {
  return `${clockLabel(pick.usableFrom)}〜${clockLabel(pick.usableUntil)}`;
}
