import municipalities from "@/data/municipalities.json";
import municipalityPoints from "@/data/municipality-points.json";
import { straightDistance } from "@/lib/meshi/derived";

/**
 * 緯度経度から、都道府県と市区町村を出す(サーバー側だけで使う)。
 * 1. 国土地理院の逆ジオコーダー(無料・キー不要・正式な市区町村の境界)で市区町村コードを取り、
 *    国土地理院の市区町村コード一覧(src/data/municipalities.json)で名前に置き換える。
 *    返事が遅いことがある(しばらく使っていないと1回目だけ5秒ほどかかる)ので、時間切れなら1回聞き直す
 * 2. それでも答えがなければ、全国の市区町村の代表地点(src/data/municipality-points.json、Wikidata)から
 *    いちばん近いものを選ぶ(通信なしで一瞬。市の境目の近くだけ、隣の市になることがある)
 * 3. 一度分かった地域は、だいたい同じ場所(約100m)なら1日覚えておく(国土地理院のデータなので、
 *    Google の保存の決まりにはかからない)
 * 出典: 国土地理院、Wikidata
 */
const GSI_URL = "https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress";
/** 1回目・聞き直しの待ち時間。合わせて最大10秒で、そのあとは代表地点で判定する。 */
const GSI_TIMEOUTS_MS = [6_000, 4_000];
/** 代表地点がこれより遠ければ、日本の市区町村の中ではない(海の上・国外)とみなす。 */
const MAX_FALLBACK_DISTANCE_M = 30_000;
/** 覚えておく長さ。代表地点で判定した(あやふやな)ものは短め。 */
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const FALLBACK_CACHE_TTL_MS = 60 * 60 * 1000;
const CACHE_MAX = 5_000;

const MUNI = (municipalities as unknown as { municipalities: Record<string, [string, string]> })
  .municipalities;
const ALL_POINTS = Object.entries(
  (municipalityPoints as unknown as { points: Record<string, [number, number]> }).points,
).map(([code, [lat, lng]]) => ({ code, lat, lng }));
/**
 * 区のある市(政令指定都市。例: 大阪市 27100 と北区 27127)は、市全体の地点を使わず区の地点だけで判定する
 * (市全体の地点は市役所の位置なので、区より大まかになるため)。
 */
const WARD_NAMES = Object.values(MUNI).map(([, city]) => city);
const POINTS = ALL_POINTS.filter((p) => {
  const name = MUNI[p.code]?.[1];
  // 「大阪市」のように、「大阪市北区」のような区がある市なら外す
  return !(name && WARD_NAMES.some((w) => w !== name && w.startsWith(name) && w.endsWith("区")));
});

export interface Locality {
  /** 例: 「福井県」 */
  prefecture: string;
  /** 例: 「福井市」「新宿区」「大阪市北区」 */
  city: string;
  /** どうやって判定したか(gsi = 国土地理院、nearest = いちばん近い代表地点) */
  source: "gsi" | "nearest";
}

const cache = new Map<string, { value: Locality; expiresAt: number }>();

/** だいたい同じ場所(緯度経度を小数第3位まで ≒ 約100m)をひとまとめにする。 */
const cacheKey = (lat: number, lng: number) => `${lat.toFixed(3)},${lng.toFixed(3)}`;

function remember(lat: number, lng: number, value: Locality) {
  if (cache.size >= CACHE_MAX) {
    // いちばん古いものから捨てる(Map は入れた順)
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  const ttl = value.source === "gsi" ? CACHE_TTL_MS : FALLBACK_CACHE_TTL_MS;
  cache.set(cacheKey(lat, lng), { value, expiresAt: Date.now() + ttl });
}

async function askGsi(lat: number, lng: number, timeoutMs: number): Promise<Locality | null> {
  const res = await fetch(`${GSI_URL}?lat=${lat}&lon=${lng}`, {
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`GSI reverse geocoder error: ${res.status}`);
  const data = (await res.json()) as { results?: { muniCd?: string } };
  const code = data.results?.muniCd;
  // 北海道などは先頭の0が付かずに返ってくるので5桁にそろえる
  const hit = code ? MUNI[code.padStart(5, "0")] : undefined;
  return hit ? { prefecture: hit[0], city: hit[1], source: "gsi" } : null;
}

/** いちばん近い市区町村の代表地点(遠すぎれば null)。 */
function nearestLocality(lat: number, lng: number): Locality | null {
  let best: { code: string; d: number } | null = null;
  for (const p of POINTS) {
    const d = straightDistance({ lat, lng }, p);
    if (!best || d < best.d) best = { code: p.code, d };
  }
  if (!best || best.d > MAX_FALLBACK_DISTANCE_M) return null;
  const hit = MUNI[best.code];
  return hit ? { prefecture: hit[0], city: hit[1], source: "nearest" } : null;
}

/** 分からなかった(海の上・国外など)ときは null。 */
export async function reverseGeocode(lat: number, lng: number): Promise<Locality | null> {
  const cached = cache.get(cacheKey(lat, lng));
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  for (const timeoutMs of GSI_TIMEOUTS_MS) {
    try {
      const found = await askGsi(lat, lng, timeoutMs);
      if (found) {
        remember(lat, lng, found);
        return found;
      }
      // 国土地理院が「市区町村なし」と答えた(海の上など)。代表地点で確かめる
      break;
    } catch (err) {
      console.warn(`[prefecture] GSI failed (${timeoutMs}ms)`, err);
    }
  }

  const nearest = nearestLocality(lat, lng);
  if (nearest) {
    console.info(`[prefecture] used nearest municipality: ${nearest.prefecture}${nearest.city}`);
    remember(lat, lng, nearest);
  }
  return nearest;
}
