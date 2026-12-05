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
import { isValidReach, radiusFor, type Reach } from "@/lib/meshi/reach";
import { filterByTravelTime } from "@/lib/google/reach-filter";

/**
 * 追加の「営業中だけ」検索(Text Search)は、お金がかかるので必要なときだけ:
 * 最初の検索が20件の上限に達していて(=取りこぼしがある)、それでも使える営業中の店が
 * これより少ないとき(夜など、人気順の20件が閉まった店で埋まったとき)。半径の大きさは問わない。
 */
const ENOUGH_OPEN_STORES = 15;
/** 営業中の店がこれだけ集まったら、次のページは取らない。 */
const TARGET_OPEN_STORES = 20;
/** 「営業中だけ」検索で、1つの範囲から取るページ数の上限(1ページ20件)。 */
const MAX_TEXT_PAGES = 2;
/**
 * 2ページ目を取るのは、この広さ以内でいちばん大きい範囲だけ。これより広い範囲は Google の
 * 候補が遠くの店で埋まりやすく、2ページ目もほぼ空のため。
 */
const PAGED_RADIUS_MAX = 2000;

function openCount(places: RawPlace[]): number {
  return places.filter((p) => p.currentOpeningHours?.openNow === true).length;
}

/**
 * 「営業中だけ」検索をする範囲。Google はまず範囲全体から候補を一定数選んでから営業中に絞るので、
 * 範囲が広いと候補が遠くの人気店(夜は閉店)で埋まり、近くの開いている店が出てこない
 * (福井駅・夜1時: 1.2km で9件 → 4km で0件)。近い範囲でも別に探して合わせる。
 * 開いている店が足りないとき(主に夜)だけなので、検索が最大4回に増えるのもそのときだけ。
 */
function openSearchRadii(radius: number): number[] {
  return [...NEAR_OPEN_SEARCH_RADII.filter((r) => r < radius), radius];
}
/** 選んだ範囲より小さい、この範囲でも「営業中だけ」検索をする(福井駅・夜1時: 300m で3件、600m で0件)。 */
const NEAR_OPEN_SEARCH_RADII = [300, 800, 2000];

/** 営業中の店を「営業中だけ」の検索で足す。失敗しても最初の検索結果はそのまま使う。 */
async function addOpenStores(
  places: RawPlace[],
  lat: number,
  lng: number,
  radius: number,
): Promise<RawPlace[]> {
  const merged = new Map(places.map((p) => [p.id, p]));
  const radii = openSearchRadii(radius);
  const pagedRadius = Math.max(...radii.filter((r) => r <= PAGED_RADIUS_MAX), radii[0]);
  let pages = 0;
  // 近い範囲から順に足す(近い店が先に並ぶように)
  const results = await Promise.all(
    radii.map(async (r) => {
      const found: RawPlace[] = [];
      let pageToken: string | undefined;
      let count = 0;
      try {
        do {
          const page = await searchOpenRestaurantsByText(
            lat,
            lng,
            r,
            pageToken,
            undefined,
            TAG_FIELDS,
          );
          count += 1;
          found.push(...page.places);
          pageToken = page.nextPageToken;
          // 次のページを取るのは、2km 以内でいちばん広い範囲で、まだ足りないときだけ
        } while (
          pageToken &&
          r === pagedRadius &&
          count < MAX_TEXT_PAGES &&
          found.length < TARGET_OPEN_STORES
        );
      } catch (err) {
        console.error(`[api/stores] open-now search (${r}m) failed`, err);
      }
      pages += count;
      return found;
    }),
  );
  for (const found of results) for (const p of found) if (!merged.has(p.id)) merged.set(p.id, p);
  console.info(
    `[api/stores] open-now search: ${radii.join("/")}m, ${pages} page(s), ` +
      `${merged.size - places.length} added`,
  );
  return [...merged.values()];
}

/**
 * いつものスワイプのお店を探す。「移動手段＋何分」(reach)から決めた半径の円で探し、
 * Google の本当の移動時間で、時間を超える店を外す。0件でも自動では広げない
 * (広げるのは画面の「もっとお店を見てみよう」から、次の時間へ)。
 */
export async function POST(request: Request) {
  let body: { lat?: number; lng?: number; mode?: unknown; minutes?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid request body" }, { status: 400 });
  }

  const { lat, lng } = body;
  if (typeof lat !== "number" || typeof lng !== "number") {
    return NextResponse.json({ error: "lat/lng is required" }, { status: 400 });
  }
  if (!isValidReach(body.mode, body.minutes)) {
    return NextResponse.json({ error: "invalid mode/minutes" }, { status: 400 });
  }
  const reach = { mode: body.mode, minutes: body.minutes } as Reach;
  const radius = radiusFor(reach);

  try {
    // 人気順と近い順の20件ずつを合わせる(夜は人気店が閉まっていて、人気順だけだと
    // 近くの開いている店がこぼれるため)。人気順の店を先に並べる。
    const [popular, nearest] = await Promise.all([
      // ひとことタグの材料(口コミなど)も一緒に取る
      searchNearbyRestaurants(lat, lng, radius, undefined, TAG_FIELDS),
      searchNearbyRestaurants(lat, lng, radius, undefined, TAG_FIELDS, "DISTANCE"),
    ]);
    const merged = new Map(popular.places.map((p) => [p.id, p]));
    for (const p of nearest.places) if (!merged.has(p.id)) merged.set(p.id, p);
    let places = [...merged.values()];
    const saturated = popular.saturated || nearest.saturated;
    console.info(
      `[api/stores] ${reach.mode} ${reach.minutes}min (${radius}m): popular ${popular.places.length}, ` +
        `nearest ${nearest.places.length}, merged ${places.length}`,
    );
    if (saturated && openCount(places) < ENOUGH_OPEN_STORES) {
      places = await addOpenStores(places, lat, lng, radius);
    }

    const now = Date.now();
    const stores = buildStores(places, { lat, lng }, (place) => opensAtFor(place, now) ?? null);
    recordStoresWithoutWebsite(stores);
    return NextResponse.json({
      stores: await filterByTravelTime({ lat, lng }, stores, reach),
      reach,
    });
  } catch (err) {
    console.error("[api/stores]", err);
    return NextResponse.json({ error: "failed to fetch stores" }, { status: 502 });
  }
}
