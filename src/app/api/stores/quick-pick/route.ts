import { NextResponse } from "next/server";
import {
  opensAtFor,
  searchNearbyRestaurants,
  searchOpenRestaurantsByText,
  type ExtraPlaceField,
  type RawPlace,
} from "@/lib/google/places";
import { buildStores } from "@/lib/google/build-stores";
import { recordStoresWithoutWebsite } from "@/lib/meshi/no-website";
import { isMockStores } from "@/lib/meshi/dev-mode";
import { MOCK_STORES } from "@/lib/meshi/mock-stores";
import { isValidReach, radiusFor, type Reach } from "@/lib/meshi/reach";
import { filterByTravelTime } from "@/lib/google/reach-filter";
import {
  clockLabel,
  jstClock,
  QUICK_PICKS,
  type QuickPick,
  type QuickPickId,
} from "@/lib/meshi/quick-picks";

const DAY = 24 * 60;

/**
 * 今日の営業時間のうち、ボタンの条件(モーニングなら10:30までに開店、ランチなら11〜14時に営業)に
 * 合うものの開店時刻(0時からの分)。合うものがなければ null、営業時間の情報がなければ undefined。
 */
function matchingOpenTime(
  place: RawPlace,
  pick: QuickPick,
  now: number,
): number | null | undefined {
  const periods = place.regularOpeningHours?.periods;
  if (!periods || periods.length === 0) return undefined;
  const { day, minutes: nowMin } = jstClock(now);
  for (const p of periods) {
    if (!p.open) continue;
    // close がない = 24時間営業
    if (!p.close) return 0;
    if (p.open.day !== day) continue;
    const open = (p.open.hour ?? 0) * 60 + (p.open.minute ?? 0);
    let close = (p.close.hour ?? 0) * 60 + (p.close.minute ?? 0);
    if (p.close.day !== p.open.day || close <= open) close += DAY; // 日をまたぐ
    // もう閉まった営業時間は使えない
    if (close <= nowMin) continue;
    const fits =
      pick.hours.kind === "opensBy"
        ? open <= pick.hours.until
        : open < pick.hours.until && close > pick.hours.from;
    if (fits) return open;
  }
  return null;
}

/**
 * スワイプ画面の上の「あるある」ボタン(モーニング・ランチなど)で探す。
 * 1. いつもの探し方(近くの飲食店)と、ボタンの言葉(「モーニング」など)の両方で探す
 * 2. Google の「朝食あり」などが「なし」の店は外す
 * 3. 今日の営業時間がボタンの条件に合わない店は外す(「ランチあり」なのに夜だけの店など)
 * 4. 「あり」の店を先に並べ、カードに「☕ モーニング 7:00〜」と出す
 * 5. 本当の移動時間で、選んだ時間(徒歩10分など)を超える店を外す
 * 範囲はいつものスワイプと同じ「移動手段＋何分」。お店の検索で Google を呼ぶのは2回。
 */
export async function POST(request: Request) {
  let body: { lat?: number; lng?: number; mode?: unknown; minutes?: unknown; id?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid request body" }, { status: 400 });
  }
  const { lat, lng } = body;
  if (typeof lat !== "number" || typeof lng !== "number") {
    return NextResponse.json({ error: "lat/lng is required" }, { status: 400 });
  }
  const pick = typeof body.id === "string" ? QUICK_PICKS[body.id as QuickPickId] : undefined;
  if (!pick) {
    return NextResponse.json({ error: "unknown quick pick" }, { status: 400 });
  }
  if (!isValidReach(body.mode, body.minutes)) {
    return NextResponse.json({ error: "invalid mode/minutes" }, { status: 400 });
  }
  const reach = { mode: body.mode, minutes: body.minutes } as Reach;
  const radius = radiusFor(reach);

  if (isMockStores()) {
    const stores = MOCK_STORES.map((s) => ({ ...s, highlight: `${pick.emoji} ${pick.label}` }));
    return NextResponse.json({ stores, reach });
  }

  try {
    const extra: ExtraPlaceField[] = [pick.servesField, "regularOpeningHours.periods"];
    const [byKeyword, nearby] = await Promise.all([
      searchOpenRestaurantsByText(lat, lng, radius, undefined, pick.keyword, extra).then(
        (r) => r.places,
      ),
      searchNearbyRestaurants(lat, lng, radius, undefined, extra).then((r) => r.places),
    ]);

    const now = Date.now();
    const kept: { place: RawPlace; serves: boolean; openAt: number | null }[] = [];
    const seen = new Set<string>();
    let droppedByFlag = 0;
    let droppedByHours = 0;
    for (const place of [...byKeyword, ...nearby]) {
      if (seen.has(place.id)) continue;
      seen.add(place.id);
      const serves = place[pick.servesField];
      if (serves === false) {
        droppedByFlag++;
        continue;
      }
      const openAt = matchingOpenTime(place, pick, now);
      // 営業時間が合わない店は外す。営業時間の情報がない店は「あり」のときだけ残す
      if (openAt === null || (openAt === undefined && serves !== true)) {
        droppedByHours++;
        continue;
      }
      kept.push({ place, serves: serves === true, openAt: openAt ?? null });
    }
    // 「あり」の店を先に(同じなら見つかった順 = 言葉で探した店が先)
    kept.sort((a, b) => Number(b.serves) - Number(a.serves));

    console.info(
      `[api/stores/quick-pick] ${pick.id} ${radius}m: keyword ${byKeyword.length}, nearby ${nearby.length}, ` +
        `dropped flag ${droppedByFlag} hours ${droppedByHours}, kept ${kept.length}`,
    );

    const openAtById = new Map(kept.map((k) => [k.place.id, k.openAt]));
    const stores = buildStores(
      kept.map((k) => k.place),
      { lat, lng },
      (place) => opensAtFor(place, now) ?? null,
    ).map((store) => {
      const openAt = openAtById.get(store.placeId);
      const time =
        openAt === null || openAt === undefined || openAt === 0
          ? ""
          : // ランチは11時より早く開く店も「11:00〜」と出す
            ` ${clockLabel(pick.hours.kind === "overlaps" ? Math.max(openAt, pick.hours.from) : openAt)}〜`;
      return { ...store, highlight: `${pick.emoji} ${pick.label}${time}` };
    });
    recordStoresWithoutWebsite(stores);
    return NextResponse.json({
      stores: await filterByTravelTime({ lat, lng }, stores, reach),
      reach,
    });
  } catch (err) {
    console.error("[api/stores/quick-pick]", err);
    return NextResponse.json({ error: "failed to fetch stores" }, { status: 502 });
  }
}
