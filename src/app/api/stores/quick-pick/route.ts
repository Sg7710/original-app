import { NextResponse } from "next/server";
import {
  opensAtFor,
  searchNearbyLocations,
  searchNearbyRestaurants,
  searchOpenRestaurantsByText,
  type ExtraPlaceField,
  type RawPlace,
} from "@/lib/google/places";
import type { Store } from "@/types/store";
import { orderByRank, rankWithAi } from "@/lib/meshi/ai-rank";
import { findChain, normalizeStoreName } from "@/lib/data/chain-stores";
import { keepChainStores, sortByNearest } from "@/lib/meshi/chain-detect";
import { reverseGeocode } from "@/lib/geo/prefecture";
import { mentionsDish, pickLocalDishes, type LocalDish } from "@/lib/meshi/local-food";
import { RANK_TAGS } from "@/lib/meshi/rank-tags";
import { SECOND_SPOT_RADIUS_M, SECOND_SPOT_TYPES } from "@/lib/meshi/rank-tags/date";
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
  type AiRankTagId,
  type ChainPick,
  type MealPick,
  type QuickPickId,
  type TypesPick,
} from "@/lib/meshi/quick-picks";

const DAY = 24 * 60;

/**
 * 今日の営業時間のうち、ボタンの条件(モーニングなら10:30までに開店、ランチなら11〜14時に営業)に
 * 合うものの開店時刻(0時からの分)。合うものがなければ null、営業時間の情報がなければ undefined。
 */
function matchingOpenTime(place: RawPlace, pick: MealPick, now: number): number | null | undefined {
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
 * スワイプ画面の上の「あるある」ボタン(モーニング・ランチ・デート・飲みなど)で探す。
 * モーニング・ランチは searchMeal、デート・飲みなどの AI 判定ボタンは searchAiRanked、
 * カフェなど種類だけで絞るボタンは searchByTypes、地元は searchLocal。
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
  // どのボタンも、いつものスワイプと同じ設定の範囲(移動手段＋何分)で探す
  const reach = { mode: body.mode, minutes: body.minutes } as Reach;

  if (isMockStores()) {
    const stores = MOCK_STORES.map((s) => ({ ...s, highlight: `${pick.emoji} ${pick.label}` }));
    return NextResponse.json({ stores, reach });
  }

  try {
    if (pick.kind === "ai") {
      // AI 判定に失敗したタグ(デートなど)は、店の代わりに理由(emptyMessage)を返す
      const ranked = await searchAiRanked(lat, lng, reach, pick.rankTag);
      return NextResponse.json({ ...ranked, reach });
    }
    if (pick.kind === "chain") {
      return NextResponse.json({ ...(await searchChains(lat, lng, reach, pick)), reach });
    }
    const stores =
      pick.kind === "types"
        ? await searchByTypes(lat, lng, reach, pick)
        : pick.kind === "local"
          ? null
          : await searchMeal(lat, lng, reach, pick);
    if (stores) return NextResponse.json({ stores, reach });
    // 地元は、0件のときの理由(場所が分からなかった など)も返す
    const local = await searchLocal(lat, lng, reach);
    return NextResponse.json({ ...local, reach });
  } catch (err) {
    console.error("[api/stores/quick-pick]", err);
    return NextResponse.json({ error: "failed to fetch stores" }, { status: 502 });
  }
}

/**
 * モーニング・ランチ:
 * 1. いつもの探し方(近くの飲食店)と、ボタンの言葉(「モーニング」など)の両方で探す
 * 2. Google の「朝食あり」などが「なし」の店は外す
 * 3. 今日の営業時間がボタンの条件に合わない店は外す(「ランチあり」なのに夜だけの店など)
 * 4. 「あり」の店を先に並べ、カードに「☕ モーニング 7:00〜」と出す
 * 5. 本当の移動時間で、選んだ時間(徒歩10分など)を超える店を外す
 * 範囲はいつものスワイプと同じ「移動手段＋何分」。お店の検索で Google を呼ぶのは2回
 * (言葉で探した結果が20件ちょうどのときは、続きのページで+1回)。
 */
async function searchMeal(lat: number, lng: number, reach: Reach, pick: MealPick) {
  const radius = radiusFor(reach);
  const extra: ExtraPlaceField[] = [pick.servesField, "regularOpeningHours.periods"];
  const [firstPage, nearby] = await Promise.all([
    searchOpenRestaurantsByText(lat, lng, radius, undefined, pick.keyword, extra),
    searchNearbyRestaurants(lat, lng, radius, undefined, extra).then((r) => r.places),
  ]);
  // 言葉で探した結果が20件ちょうど(続きがある)なら、続きのページも1回取る。失敗しても1ページ目で続ける
  const secondPage = firstPage.nextPageToken
    ? await searchOpenRestaurantsByText(
        lat,
        lng,
        radius,
        firstPage.nextPageToken,
        pick.keyword,
        extra,
      ).catch((err) => {
        console.error(`[api/stores/quick-pick] ${pick.id}: next page failed`, err);
        return null;
      })
    : null;
  const byKeyword = [...firstPage.places, ...(secondPage?.places ?? [])];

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
    `[api/stores/quick-pick] ${pick.id} ${radius}m: Google calls ${firstPage.nextPageToken ? 3 : 2}, ` +
      `keyword ${firstPage.places.length}+${secondPage?.places.length ?? 0}, nearby ${nearby.length}, ` +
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
  return filterByTravelTime({ lat, lng }, stores, reach);
}

/** 料理の種類ではない、どの店にも付くサブの種類(plainOnlyTypes の判定で無視する)。 */
const PLAIN_TYPES = new Set(["restaurant", "food", "point_of_interest", "establishment"]);

/**
 * 種類だけで絞るボタン(カフェなど。AI は使わない):
 * 1. 人気順と近い順で、ボタンの種類(カフェ・喫茶など)の店を探す
 * 2. 営業中の候補が少ないとき(夜など)は、ボタンの言葉(「カフェ」)で営業中の店だけを追加で探す
 *    (言葉で探した店は、ボタンの種類の店だけ残す)
 * 3. 外す種類(ネットカフェなど)がサブの種類も含めて1つでも付いている店と、店名に外す言葉が
 *    入っている店を外す
 * 4. 本当の移動時間で、選んだ時間(徒歩10分など)を超える店を外す
 * 範囲はいつものスワイプと同じ「移動手段＋何分」。取る項目はいつもの検索と同じ料金区分
 * (サブの種類 types は基本の項目)。Google を呼ぶのは2回(デートのようにジャンルごとに分けて探すボタンは
 * ジャンルの数。候補が少ないときは+1回) + 移動時間。
 */
async function searchByTypes(
  lat: number,
  lng: number,
  reach: Reach,
  pick: TypesPick,
): Promise<Store[]> {
  const radius = radiusFor(reach);
  const fields: ExtraPlaceField[] = ["types"];
  // ジャンルごとに分けて探す(デートなど)か、まとめて人気順・近い順の2回探す(カフェなど)
  const searches = pick.searchGroups
    ? pick.searchGroups.map((g) => ({
        label: g.label,
        run: () =>
          searchNearbyRestaurants(
            lat,
            lng,
            radius,
            g.primaryTypes,
            fields,
            "POPULARITY",
            g.excludedPrimaryTypes,
          ),
      }))
    : [
        {
          label: "popular",
          run: () => searchNearbyRestaurants(lat, lng, radius, pick.primaryTypes, fields),
        },
        {
          label: "nearest",
          run: () =>
            searchNearbyRestaurants(lat, lng, radius, pick.primaryTypes, fields, "DISTANCE"),
        },
      ];
  let calls = searches.length;
  const results = await Promise.all(
    searches.map((s) =>
      s.run().catch((err) => {
        // 1つのジャンルが失敗しても、ほかのジャンルの結果で続ける(全部失敗したらエラー)
        console.error(`[api/stores/quick-pick] ${pick.id}: ${s.label} search failed`, err);
        return null;
      }),
    ),
  );
  if (results.every((r) => r === null)) throw new Error(`${pick.id}: all searches failed`);
  const perSearch = searches.map((s, i) => `${s.label} ${results[i]?.places.length ?? "失敗"}`);

  const kept = new Map<string, RawPlace>();
  let droppedByType = 0;
  let droppedByName = 0;
  const nameWords = pick.excludedNameWords.map(normalizeStoreName);
  const plainNameWords = (pick.plainOnlyExcludedNameWords ?? []).map(normalizeStoreName);
  const add = (places: RawPlace[], onlyPickTypes = false) => {
    for (const p of places) {
      if (kept.has(p.id)) continue;
      if (
        (onlyPickTypes || pick.exactPrimaryTypes) &&
        !pick.primaryTypes.includes(p.primaryType ?? "")
      ) {
        if (!onlyPickTypes) droppedByType++;
        continue;
      }
      const types = [p.primaryType ?? "", ...(p.types ?? [])];
      if (types.some((t) => pick.excludedAnyTypes.includes(t))) {
        droppedByType++;
        continue;
      }
      // 和食店などは、サブの種類に料理の種類が付いていない店だけ(ラーメン屋・寿司屋などを外す)
      if (
        pick.plainOnlyTypes?.includes(p.primaryType ?? "") &&
        types.some((t) => !PLAIN_TYPES.has(t) && t !== p.primaryType)
      ) {
        droppedByType++;
        continue;
      }
      const name = p.displayName?.text ?? "";
      const normalized = normalizeStoreName(name);
      // 和食店などは、店名でも見分ける(立ち食いうどん・定食屋など)
      if (
        pick.plainOnlyTypes?.includes(p.primaryType ?? "") &&
        plainNameWords.some((w) => normalized.includes(w))
      ) {
        droppedByName++;
        continue;
      }
      if (
        nameWords.some((w) => normalized.includes(w)) ||
        (pick.excludeChains && isExcludedChain(name, pick.allowedChainCategories))
      ) {
        droppedByName++;
        continue;
      }
      kept.set(p.id, p);
    }
  };
  add(results.flatMap((r) => r?.places ?? []));
  let added = 0;
  if (kept.size < ENOUGH_AI_CANDIDATES) {
    const before = kept.size;
    calls++;
    try {
      const open = await searchOpenRestaurantsByText(
        lat,
        lng,
        radius,
        undefined,
        pick.keyword,
        fields,
      );
      add(open.places, true);
    } catch (err) {
      console.error(`[api/stores/quick-pick] ${pick.id}: open-now search failed`, err);
    }
    added = kept.size - before;
  }

  const now = Date.now();
  const stores = buildStores([...kept.values()], { lat, lng }, (p) => opensAtFor(p, now) ?? null);
  recordStoresWithoutWebsite(stores);
  const reachable = await filterByTravelTime({ lat, lng }, stores, reach);
  console.info(
    `[api/stores/quick-pick] ${pick.id} ${reach.mode} ${reach.minutes}min (${radius}m): ` +
      `Google calls ${calls} [${perSearch.join(", ")}], open-now added ${added}, ` +
      `dropped type ${droppedByType} name ${droppedByName}, kept ${kept.size}, reachable ${reachable.length}`,
  );
  return pick.highlight ? reachable.map((s) => ({ ...s, highlight: pick.highlight })) : reachable;
}

/**
 * 地元(今いる都道府県の名物を出している店):
 * 1. 今いる場所の都道府県・市区町村を、国土地理院の逆ジオコーダーで出す
 * 2. その都道府県の名物を最大3品選ぶ(@/lib/meshi/local-food の pickLocalDishes)
 * 3. 名物ごとに、検索キーワード(先頭のもの)で営業中の店を Text Search で探す(いつもの範囲)
 * 4. 重なりを除き、店名・説明・口コミに名物の言葉が入っている店を「確認済み」として先に並べる
 * 5. カードのタグに、どの名物で見つかったかを出す。本当の移動時間で範囲外の店を外す
 * Text Search は名物の数だけ(最大3回)。確認に口コミ・説明を使うので Enterprise + Atmosphere。
 * データにない都道府県や、店が0件のときは空を返す(画面は「この地域の名物の店が見つかりませんでした」)。
 */
async function searchLocal(
  lat: number,
  lng: number,
  reach: Reach,
): Promise<{ stores: Store[]; emptyMessage?: string }> {
  const where = await reverseGeocode(lat, lng);
  if (!where) return { stores: [], emptyMessage: "今いる場所の地域が分かりませんでした" };
  const month = jstMonth(Date.now());
  const dishes = pickLocalDishes(where.prefecture, where.city, month);
  if (dishes.length === 0) {
    console.info(`[api/stores/quick-pick] local ${where.prefecture}${where.city}: no dishes`);
    return { stores: [] };
  }

  const radius = radiusFor(reach);
  const fields: ExtraPlaceField[] = ["reviews", "editorialSummary", "types"];
  const results = await Promise.all(
    dishes.map((dish) =>
      searchOpenRestaurantsByText(lat, lng, radius, undefined, dish.searchKeywords[0], fields)
        .then((r) => r.places)
        .catch((err) => {
          console.error(`[api/stores/quick-pick] local: search for ${dish.name} failed`, err);
          return [] as RawPlace[];
        }),
    ),
  );

  // 店ごとに、どの名物で見つかったか・名物の言葉が店名や口コミに入っていたか
  const found = new Map<string, { place: RawPlace; dishes: LocalDish[]; verified: boolean }>();
  results.forEach((places, i) => {
    const dish = dishes[i];
    for (const place of places) {
      const text = [
        place.displayName?.text ?? "",
        place.editorialSummary?.text ?? "",
        ...(place.reviews ?? []).map((r) => r.originalText?.text ?? r.text?.text ?? ""),
      ].join(" ");
      const entry = found.get(place.id) ?? { place, dishes: [], verified: false };
      if (!entry.dishes.includes(dish)) entry.dishes.push(dish);
      entry.verified ||= mentionsDish(dish, text);
      found.set(place.id, entry);
    }
  });
  // 飲食店ではない店(コンビニなど)は外す。牛丼チェーンのようなファストフード・ファミレスは、
  // 名物が確認できなかったときだけ外す(佐世保バーガー・静岡の「さわやか」のように、
  // 名物そのものを出すチェーンもあるため)
  const entries = [...found.values()]
    .filter(({ place, verified }) => {
      const types = [place.primaryType ?? "", ...(place.types ?? [])];
      if (LOCAL_NOT_RESTAURANT.has(place.primaryType ?? "")) return false;
      const name = place.displayName?.text ?? "";
      if (LOCAL_EXCLUDED_NAME_WORDS.some((w) => name.includes(w))) return false;
      if (verified) return true;
      // 確認できなかった店で、主な種類が「テイクアウト」の店は外す。自販機・無人販売所の一部が
      // 「テイクアウト(サブの種類に飲食店)」で登録されているため(札幌の「だし道楽」など)。
      // テイクアウトの名物店(たこ焼き屋など)は、店名や口コミで確認できれば残る
      if (place.primaryType === "meal_takeaway") return false;
      // 確認できなかった店は、飲食店の種類が付いている店だけ(だしの自販機などを外す)
      const isEatery = types.some(
        (t) => t === "restaurant" || t === "cafe" || t === "bar" || t.endsWith("_restaurant"),
      );
      return isEatery && !types.some((t) => LOCAL_CHAIN_TYPES.has(t));
    })
    // 確認済みを先に(同じなら、優先度の高い名物で見つかった順のまま)
    .sort((a, b) => Number(b.verified) - Number(a.verified));

  const now = Date.now();
  const byId = new Map(entries.map((e) => [e.place.id, e]));
  const stores = buildStores(
    entries.map((e) => e.place),
    { lat, lng },
    (p) => opensAtFor(p, now) ?? null,
  ).map((store) => {
    const e = byId.get(store.placeId)!;
    return {
      ...store,
      highlight: e.verified ? "📍 名物を確認済み" : "📍 名物の候補",
      tags: e.dishes.map((d) => d.name).slice(0, 3),
    };
  });
  recordStoresWithoutWebsite(stores);
  const reachable = await filterByTravelTime({ lat, lng }, stores, reach);
  console.info(
    `[api/stores/quick-pick] local ${where.prefecture}${where.city} ${month}月 ` +
      `${reach.mode} ${reach.minutes}min (${radius}m): dishes ${dishes.map((d) => d.name).join("/")}, ` +
      `found ${found.size}, kept ${entries.length} (verified ${entries.filter((e) => e.verified).length}), ` +
      `reachable ${reachable.length}`,
  );
  return { stores: reachable };
}

/** 地元で外す、飲食店ではない店(口コミに名物が出てきても、お店で食べられないため)。 */
const LOCAL_NOT_RESTAURANT = new Set([
  "convenience_store",
  "supermarket",
  "grocery_store",
  "drugstore",
  "gas_station",
  "department_store",
]);
/** 地元で、店名にこの言葉が入っていたらいつでも外す(自販機・無人販売所。Google に自販機の種類はない)。 */
const LOCAL_EXCLUDED_NAME_WORDS = ["自販機", "自動販売機", "無人販売"];
/** 地元で、名物が確認できなかったときに外すチェーン系の種類(牛丼チェーンなど)。 */
const LOCAL_CHAIN_TYPES = new Set(["fast_food_restaurant", "family_restaurant"]);

/** 日本時間の月(1〜12)。 */
function jstMonth(now: number): number {
  return new Date(now + 9 * 60 * 60 * 1000).getUTCMonth() + 1;
}

/** AI 判定ボタンの候補がこれより少なければ、営業中の店だけの検索で足す。 */
const ENOUGH_AI_CANDIDATES = 10;

/**
 * AI 判定ボタン(デート・飲みなど。タグごとの設定は @/lib/meshi/rank-tags):
 * 1. 人気順と近い順で(飲みなどはジャンルごとに分けて)、タグの種類の店を探す(口コミなど判定に使う項目も取る)。
 *    営業中の候補が少ないとき(夜など)は、タグの言葉(「居酒屋」など)で営業中の店だけを追加で探す
 * 2. 種類で分かる、タグの必須条件に合わない店を外す
 * 3. 本当の移動時間で、設定の範囲(徒歩10分など)を超える店を外す
 * 4. (デートだけ)候補の近く(300m以内)のバーの数を数える(バーを1回まとめて探す)
 * 5. AI(Gemini)が点数とタグ(デートは向きも)をつけ、点数の高い順に並べる。
 *    点数0(必須条件に合わない)の店は外す。AI に聞けなかったときは通常の並びで出す。
 *    デートなど strict のタグは、決まった点数未満の店を出さず、AI に聞けなかったときは店を出さずに
 *    「判定に失敗しました」と返す。チェーン店を外すタグ(デート)は、店名で外す
 * Google を呼ぶのは、お店の検索2回(飲みのようにジャンルごとに分けて探すタグはジャンルの数。
 * 候補が少ないときは+1回) + 移動時間。
 */
async function searchAiRanked(
  lat: number,
  lng: number,
  reach: Reach,
  tagId: AiRankTagId,
): Promise<{ stores: Store[]; emptyMessage?: string }> {
  const tag = RANK_TAGS[tagId];
  const radius = radiusFor(reach);
  // ジャンルごとに分けて探す(飲みなど)か、まとめて人気順・近い順の2回探す
  const searches = tag.searchGroups
    ? tag.searchGroups.map((g) => ({
        label: g.label,
        run: () =>
          searchNearbyRestaurants(
            lat,
            lng,
            radius,
            g.primaryTypes,
            tag.fields,
            "POPULARITY",
            g.excludedPrimaryTypes,
          ),
      }))
    : [
        {
          label: "popular",
          run: () => searchNearbyRestaurants(lat, lng, radius, tag.primaryTypes, tag.fields),
        },
        {
          label: "nearest",
          run: () =>
            searchNearbyRestaurants(lat, lng, radius, tag.primaryTypes, tag.fields, "DISTANCE"),
        },
      ];
  let calls = searches.length;
  const [results, bars] = await Promise.all([
    Promise.all(
      searches.map((s) =>
        s.run().catch((err) => {
          // 1つのジャンルが失敗しても、ほかのジャンルの結果で続ける(全部失敗したらエラー)
          console.error(`[api/stores/quick-pick] ${tag.id}: ${s.label} search failed`, err);
          return null;
        }),
      ),
    ),
    // 候補の端から300m先のバーまで数えられるように、少し広く探す。失敗しても0軒として続ける
    tag.needsBars
      ? searchNearbyLocations(lat, lng, radius + SECOND_SPOT_RADIUS_M, SECOND_SPOT_TYPES).catch(
          (err) => {
            console.error(`[api/stores/quick-pick] ${tag.id}: bar search failed`, err);
            return [];
          },
        )
      : Promise.resolve([]),
  ]);

  if (results.every((r) => r === null)) throw new Error(`${tag.id}: all searches failed`);
  const perSearch = searches.map((s, i) => `${s.label} ${results[i]?.places.length ?? "失敗"}`);
  // 見つかったグループ(AI に渡す候補を、グループから順番に取るため)
  const groupOf = new Map<string, number>();
  results.forEach((r, i) => r?.places.forEach((p) => groupOf.has(p.id) || groupOf.set(p.id, i)));

  const rawById = new Map<string, RawPlace>();
  /**
   * 候補に足す。種類で分かる向かない店(主な種類・サブの種類)は外す。
   * onlyTagTypes: 言葉で探した店は種類で絞られていないので、タグで探す種類の店だけ残す(銭湯などを外す)
   */
  const add = (places: RawPlace[], onlyTagTypes = false) => {
    for (const p of places) {
      if (rawById.has(p.id)) continue;
      if (tag.excludedTypes.has(p.primaryType ?? "")) continue;
      if ((p.types ?? []).some((t) => tag.excludedAnyTypes.has(t))) continue;
      if (onlyTagTypes && !tag.primaryTypes.includes(p.primaryType ?? "")) continue;
      if (tag.excludeChains && findChain(p.displayName?.text ?? "")) continue;
      rawById.set(p.id, p);
    }
  };
  add(results.flatMap((r) => r?.places ?? []));
  // 人気順・近い順の20件は閉まった店で埋まることがある(夜など)。営業中の候補が少なければ、
  // 営業中の店だけを言葉で追加で探す。失敗しても今の候補で続ける
  let added = 0;
  if (rawById.size < ENOUGH_AI_CANDIDATES) {
    const before = rawById.size;
    calls++;
    try {
      const open = await searchOpenRestaurantsByText(
        lat,
        lng,
        radius,
        undefined,
        tag.openSearchKeyword,
        tag.fields,
      );
      add(open.places, true);
    } catch (err) {
      console.error(`[api/stores/quick-pick] ${tag.id}: open-now search failed`, err);
    }
    added = rawById.size - before;
  }
  const now = Date.now();
  const built = buildStores([...rawById.values()], { lat, lng }, (p) => opensAtFor(p, now) ?? null);
  recordStoresWithoutWebsite(built);
  const reachable = interleaveByGroup(
    await filterByTravelTime({ lat, lng }, built, reach),
    groupOf,
  );

  const ranks = await rankWithAi(tag, reachable, rawById, { now, bars });
  console.info(
    `[api/stores/quick-pick] ${tag.id} ${reach.mode} ${reach.minutes}min (${radius}m): ` +
      `Google calls ${calls} [${perSearch.join(", ")}], ` +
      `open-now added ${added}, candidates ${rawById.size}, reachable ${reachable.length}, ` +
      `bars ${bars.length}, ` +
      `ranked ${ranks ? "yes" : tag.strict ? "no (failure message)" : "no (normal order)"}`,
  );
  if (ranks) return { stores: orderByRank(tag, reachable, ranks) };
  // 判定していない店を「デート向き」として出さない
  if (tag.strict) return { stores: [], emptyMessage: tag.strict.failureMessage };
  return { stores: reachable };
}

/**
 * チェーン店:
 * 1. キーワード(「回転寿司」「カフェ」など)ごとに、営業中の店を Text Search で探す(いつもの範囲)。
 *    20件ちょうど返ってきた(続きがある)キーワードだけ、続きのページも1回取る
 * 2. 同じ店(placeId)を1件にまとめ、チェーン店(リスト + 自動判定)だけを残す
 *    (自動判定は、取れた店全部の中で「同じ名前」「同じ公式サイト」を比べる)
 * 3. 本当の移動時間で、設定の範囲(徒歩10分など)を超える店を外し、近い順に並べる
 * Google を呼ぶのは、キーワードの数(6回) + 続きのページ(最大6回) + 移動時間。
 */
async function searchChains(
  lat: number,
  lng: number,
  reach: Reach,
  pick: ChainPick,
): Promise<{ stores: Store[] }> {
  const radius = radiusFor(reach);
  let calls = 0;
  const search = async (keyword: string, pageToken?: string) => {
    calls++;
    try {
      return await searchOpenRestaurantsByText(lat, lng, radius, pageToken, keyword);
    } catch (err) {
      // 1つのキーワードが失敗しても、ほかのキーワードの結果で続ける
      console.error(`[api/stores/quick-pick] chain: search "${keyword}" failed`, err);
      return { places: [] as RawPlace[], nextPageToken: undefined };
    }
  };
  const firstPages = await Promise.all(pick.keywords.map((k) => search(k)));
  const secondPages = await Promise.all(
    firstPages.map((page, i) =>
      page.nextPageToken ? search(pick.keywords[i], page.nextPageToken) : null,
    ),
  );

  const perKeyword = pick.keywords.map(
    (k, i) => `${k} ${firstPages[i].places.length}+${secondPages[i]?.places.length ?? 0}`,
  );
  const all = [...firstPages, ...secondPages].flatMap((page) => page?.places ?? []);
  const unique = [...new Map(all.map((p) => [p.id, p])).values()];

  const now = Date.now();
  const built = buildStores(unique, { lat, lng }, (p) => opensAtFor(p, now) ?? null);
  recordStoresWithoutWebsite(built);
  const chains = keepChainStores(built);
  const reachable = sortByNearest(await filterByTravelTime({ lat, lng }, chains, reach));
  const fromList = chains.filter((s) => !s.tags?.[0]?.endsWith("／チェーン店")).length;
  console.info(
    `[api/stores/quick-pick] chain ${reach.mode} ${reach.minutes}min (${radius}m): ` +
      `Google calls ${calls}, [${perKeyword.join(", ")}], found ${all.length}, unique ${unique.length}, ` +
      `chains ${chains.length} (list ${fromList}, auto ${chains.length - fromList}), ` +
      `shown ${reachable.length}`,
  );
  return { stores: reachable };
}

/**
 * 見つかったグループから順番に1軒ずつ並べ直す(居酒屋→バー→海鮮→その他→居酒屋…)。
 * AI に渡す候補は先頭から最大25軒なので、1つのジャンルだけで埋まらないようにする。
 * グループのない店(言葉で追加で探した店)は最後に並べる。グループの中の順番は変えない。
 */
function interleaveByGroup(stores: Store[], groupOf: Map<string, number>): Store[] {
  const queues = new Map<number, Store[]>();
  const rest: Store[] = [];
  for (const s of stores) {
    const g = groupOf.get(s.placeId);
    if (g === undefined) rest.push(s);
    else queues.set(g, [...(queues.get(g) ?? []), s]);
  }
  const lists = [...queues.entries()].sort(([a], [b]) => a - b).map(([, list]) => list);
  const out: Store[] = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) {
    for (const l of lists) if (i < l.length) out.push(l[i]);
  }
  return [...out, ...rest];
}

/** チェーン店で、残すカテゴリ(飲みの「居酒屋」など)ではない店か。 */
function isExcludedChain(name: string, allowedCategories: string[] = []): boolean {
  const chain = findChain(name);
  return chain !== null && !allowedCategories.includes(chain.category);
}
