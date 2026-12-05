import { NextResponse } from "next/server";
import {
  opensAtFor,
  searchNearbyRestaurants,
  searchOpenRestaurantsByText,
  TAG_FIELDS,
  type RawPlace,
} from "@/lib/google/places";
import { buildStores } from "@/lib/google/build-stores";
import { recordStoresWithoutWebsite } from "@/lib/meshi/no-website";
import { isMockStores } from "@/lib/meshi/dev-mode";
import { MOCK_STORES } from "@/lib/meshi/mock-stores";
import { GRILL_PLACE_TYPES } from "@/lib/meshi/grill";
import { placesMatchingMustHave } from "@/lib/meshi/grill-judge";
import { isValidReach, radiusFor, type Reach } from "@/lib/meshi/reach";
import { filterByTravelTime } from "@/lib/google/reach-filter";

/** 種類が細かく登録されていない店。言葉で探した結果から外さない。 */
const GENERIC_TYPES = new Set(["restaurant", "food"]);

/**
 * Grill me で決めた条件でお店を探す。言葉で探す(Google マップの検索窓と同じ)分を先に、
 * 種類で探す分をあとに並べ、重なりを除く。どちらも今の検索と同じく、写真のない店・
 * 閉まっている店は places.ts で外れる。
 * - 範囲はいつものスワイプと同じ「移動手段＋何分」(reach)。その半径で探し、本当の移動時間で
 *   時間を超える店を外す。自動では広げない(広げるのは画面のボタンから)。
 * - mustHave(「食べ放題」など言葉でしか探せない条件)があるときは、種類だけで探す分を使わない
 *   (食べ放題でない寿司屋・中華屋なども混ざってしまうため)。代わりに言葉で探した店の口コミを
 *   AI に読ませて、当てはまる店だけ残す(AI に聞けなかったときは、言葉そのもので判定する)。
 */
export async function POST(request: Request) {
  let body: {
    lat?: number;
    lng?: number;
    mode?: unknown;
    minutes?: unknown;
    types?: unknown;
    keyword?: unknown;
    mustHave?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid request body" }, { status: 400 });
  }

  const { lat, lng } = body;
  if (typeof lat !== "number" || typeof lng !== "number") {
    return NextResponse.json({ error: "lat/lng is required" }, { status: 400 });
  }
  const types = Array.isArray(body.types)
    ? body.types.filter((t): t is string => typeof t === "string" && t in GRILL_PLACE_TYPES)
    : [];
  const keyword = typeof body.keyword === "string" ? body.keyword.trim().slice(0, 40) : "";
  if (!isValidReach(body.mode, body.minutes)) {
    return NextResponse.json({ error: "invalid mode/minutes" }, { status: 400 });
  }
  const reach = { mode: body.mode, minutes: body.minutes } as Reach;
  const radius = radiusFor(reach);
  const mustHave =
    typeof body.mustHave === "string" && body.mustHave.trim() && keyword
      ? body.mustHave.trim().slice(0, 12)
      : null;
  if (types.length === 0 && !keyword) {
    return NextResponse.json({ error: "types or keyword is required" }, { status: 400 });
  }

  if (isMockStores()) {
    return NextResponse.json({ stores: MOCK_STORES, reach });
  }

  try {
    const [byKeyword, byType] = await Promise.all([
      keyword
        ? searchOpenRestaurantsByText(
            lat,
            lng,
            radius,
            undefined,
            keyword,
            TAG_FIELDS,
          ).then((r) => r.places)
        : Promise.resolve([]),
      types.length > 0 && !mustHave
        ? searchNearbyRestaurants(lat, lng, radius, types.slice(0, 50), TAG_FIELDS).then(
            (r) => r.places,
          )
        : Promise.resolve([]),
    ]);
    // 言葉で探した店は、Google マップと同じく言葉の近さで選ばれるので、気分と違う種類も
    // 混ざる(「さっぱり」で家系ラーメンなど)。AI が選んだ種類に合う店と、種類が
    // 「飲食店」としか登録されていない店(小さな店に多い)だけ残す。
    // 外せない条件があるときは口コミで確かめるので、AI が選んだ種類ではなく、飲食店の種類
    // 全体で絞る(銭湯などは外し、バイキング店などは残す)。
    const fitsMood = (p: RawPlace) =>
      (!!mustHave && (!p.primaryType || p.primaryType in GRILL_PLACE_TYPES)) ||
      types.length === 0 ||
      !p.primaryType ||
      GENERIC_TYPES.has(p.primaryType) ||
      types.includes(p.primaryType);
    const merged = new Map<string, RawPlace>();
    for (const p of [...byKeyword.filter(fitsMood), ...byType]) {
      if (!merged.has(p.id)) merged.set(p.id, p);
    }
    let places = [...merged.values()];
    const matched = mustHave ? await placesMatchingMustHave(mustHave, places) : null;
    if (matched) places = places.filter((p) => matched.has(p.id));
    console.info(
      `[api/stores/grill] ${radius}m mustHave=${mustHave ?? "-"} "${keyword}": keyword ${byKeyword.length}, type ${byType.length}, total ${merged.size}` +
        (matched ? `, matched ${matched.size}` : ""),
    );

    const now = Date.now();
    const stores = buildStores(places, { lat, lng }, (place) => opensAtFor(place, now) ?? null).map(
      (store) =>
        matched && mustHave ? { ...store, highlight: `✓ 口コミに「${mustHave}」` } : store,
    );
    recordStoresWithoutWebsite(stores);
    return NextResponse.json({
      stores: await filterByTravelTime({ lat, lng }, stores, reach),
      reach,
    });
  } catch (err) {
    console.error("[api/stores/grill]", err);
    return NextResponse.json({ error: "failed to fetch stores" }, { status: 502 });
  }
}
