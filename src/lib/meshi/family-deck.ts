import type { Store } from "@/types/store";

/**
 * 家族ボタンとこどもモードで、AI の判定(Store.family)からどの店を出すかを決める。
 * 判定は1回で、2つが同じ結果を使う(判定は @/lib/meshi/family-rank)。画面側でも使う。
 *
 * - 家族: familyExcluded が false かつ familyScore が 60 以上。familyScore の高い順
 * - こども: kidsExcluded が false かつ familyScore が 50 以上。kidsScore の高い順
 *   (家族で外された店(familyExcluded)も出さない。AI の答えが食い違ったときのため)
 */
export const FAMILY_MIN_SCORE = 60;
export const KIDS_MIN_FAMILY_SCORE = 50;

export function fitsFamily(store: Store): boolean {
  const f = store.family;
  return !!f && !f.familyExcluded && f.familyScore >= FAMILY_MIN_SCORE;
}

export function fitsKids(store: Store): boolean {
  const f = store.family;
  return !!f && !f.kidsExcluded && !f.familyExcluded && f.familyScore >= KIDS_MIN_FAMILY_SCORE;
}

/** 家族ボタンの山: 家族向きの店を familyScore の高い順に。カードに一言をつける。 */
export function familyDeck(stores: Store[]): Store[] {
  return stores
    .filter(fitsFamily)
    .sort((a, b) => b.family!.familyScore - a.family!.familyScore)
    .map((s) => ({ ...s, highlight: "👨‍👩‍👧 家族向き" }));
}

/** こどもモードの山: 子ども向きの店を kidsScore の高い順に。カードに一言をつける。 */
export function kidsDeck(stores: Store[]): Store[] {
  return stores
    .filter(fitsKids)
    .sort((a, b) => b.family!.kidsScore - a.family!.kidsScore)
    .map((s) => ({ ...s, highlight: "🧒 こども向き" }));
}
