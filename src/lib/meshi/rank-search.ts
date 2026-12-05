import {
  opensAtFor,
  searchNearbyLocations,
  searchNearbyRestaurants,
  searchOpenRestaurantsByText,
  type RawPlace,
} from "@/lib/google/places";
import type { Store } from "@/types/store";
import type { RankSearchConfig } from "@/lib/meshi/ai-rank";
import { findChain } from "@/lib/data/chain-stores";
import { SECOND_SPOT_RADIUS_M, SECOND_SPOT_TYPES } from "@/lib/meshi/rank-tags/date";
import { buildStores } from "@/lib/google/build-stores";
import { recordStoresWithoutWebsite } from "@/lib/meshi/no-website";
import { radiusFor, type Reach } from "@/lib/meshi/reach";
import { filterByTravelTime } from "@/lib/google/reach-filter";

/**
 * AI に判定してもらう候補店を集める(AI 判定ボタンと、家族・こどもの判定で共通。サーバー側だけで使う)。
 * 1. 人気順と近い順で(ジャンルごとに分けるタグはジャンルごとに)、タグの種類の店を探す
 *    (口コミなど判定に使う項目も取る)。営業中の候補が少ないとき(夜など)は、タグの言葉で
 *    営業中の店だけを追加で探す
 * 2. 種類・店名などで分かる、向かない店を外す
 * 3. 本当の移動時間で、設定の範囲(徒歩10分など)を超える店を外す
 * 4. (needsBars のタグだけ)近くのバーを1回まとめて探す
 * Google を呼ぶのは、お店の検索2回(ジャンルごとに分けて探すタグはジャンルの数。
 * 候補が少ないときは+1回) + 移動時間。
 */

/** 候補がこれより少なければ、営業中の店だけの検索で足す。 */
const ENOUGH_AI_CANDIDATES = 10;

export interface RankCandidates {
  /** 範囲内の店(ジャンルが偏らないように並べ直したもの。AI にはこの先頭から渡す) */
  reachable: Store[];
  rawById: Map<string, RawPlace>;
  bars: { id: string; lat: number; lng: number }[];
  now: number;
  /** ログ用 */
  log: string;
}

export async function gatherRankCandidates(
  lat: number,
  lng: number,
  reach: Reach,
  tag: RankSearchConfig,
): Promise<RankCandidates> {
  const radius = radiusFor(reach);
  // ジャンルごとに分けて探すか、まとめて人気順・近い順の2回探す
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
          console.error(`[rank-search] ${tag.id}: ${s.label} search failed`, err);
          return null;
        }),
      ),
    ),
    // 候補の端から300m先のバーまで数えられるように、少し広く探す。失敗しても0軒として続ける
    tag.needsBars
      ? searchNearbyLocations(lat, lng, radius + SECOND_SPOT_RADIUS_M, SECOND_SPOT_TYPES).catch(
          (err) => {
            console.error(`[rank-search] ${tag.id}: bar search failed`, err);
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
  let excludedByCode = 0;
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
      if (tag.excludePlace?.(p)) {
        excludedByCode++;
        continue;
      }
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
      console.error(`[rank-search] ${tag.id}: open-now search failed`, err);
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
  const log =
    `${tag.id} ${reach.mode} ${reach.minutes}min (${radius}m): ` +
    `Google calls ${calls} [${perSearch.join(", ")}], open-now added ${added}, ` +
    `excluded by code ${excludedByCode}, candidates ${rawById.size}, reachable ${reachable.length}, ` +
    `bars ${bars.length}`;
  return { reachable, rawById, bars, now, log };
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
