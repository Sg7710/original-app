/**
 * お店が見つからなかったときに出す、時間帯による理由(日本時間)。
 * 「近くにお店がない」のではなく「今は開いている店が少ない時間」だと分かるようにする。
 * とくに理由がない時間帯は null。
 */
export function closedHoursReason(now: number): string | null {
  const d = new Date(now + 9 * 60 * 60 * 1000);
  const minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
  if (minutes >= 14 * 60 + 30 && minutes < 17 * 60) {
    return "この時間はお昼休みのお店が多いです。17時ごろからまた開き始めます。";
  }
  if (minutes >= 22 * 60 || minutes < 5 * 60) {
    return "夜遅くは、開いているお店が少ない時間です。";
  }
  if (minutes < 7 * 60) {
    return "朝早くは、開いているお店が少ない時間です。";
  }
  return null;
}
