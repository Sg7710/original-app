import { straightDistance } from "@/lib/meshi/derived";

const PLACE_FIELDS = [
  "id",
  "displayName",
  "primaryType",
  "primaryTypeDisplayName",
  "priceLevel",
  "priceRange",
  "photos",
  "location",
  // 公式ホームページ。値段・営業時間と同じEnterprise区分なので、足しても料金は変わらない。
  "websiteUri",
];
// 今週の営業時間(periods)は、開いているかをアプリで計算するため(openNow などと同じ料金区分)。
const SEARCH_FIELD_MASK = [
  ...PLACE_FIELDS,
  "currentOpeningHours.openNow",
  "currentOpeningHours.nextOpenTime",
  "currentOpeningHours.nextCloseTime",
  "currentOpeningHours.periods",
]
  .map((f) => `places.${f}`)
  .join(",");
// 食べたいリストの「営業中だけ」用に営業中かどうかも取る(値段と同じ料金区分の項目)。
const DETAILS_FIELD_MASK = [
  ...PLACE_FIELDS,
  "currentOpeningHours.openNow",
  "currentOpeningHours.nextOpenTime",
  "currentOpeningHours.nextCloseTime",
  "currentOpeningHours.periods",
].join(",");

/** Stores that open within this window are shown after the open ones, labelled with the time. */
const OPENS_SOON_MS = 30 * 60 * 1000;

/**
 * Places whose *primary* type is one of these get returned for `restaurant`
 * only because they contain one (a hotel with a restaurant, a shopping mall).
 */
const NON_RESTAURANT_PRIMARY_TYPES = new Set([
  "lodging",
  "hotel",
  "resort_hotel",
  "shopping_mall",
  "department_store",
  "train_station",
  "transit_station",
  "subway_station",
  "bus_station",
  "airport",
  "tourist_attraction",
  "wedding_venue",
  "event_venue",
  "golf_course",
  "amusement_park",
]);

interface GoogleMoney {
  currencyCode?: string;
  units?: string;
}

export interface RawPlace {
  id: string;
  displayName?: { text: string };
  primaryType?: string;
  primaryTypeDisplayName?: { text: string };
  priceLevel?: string;
  priceRange?: { startPrice?: GoogleMoney; endPrice?: GoogleMoney };
  photos?: Array<{
    name: string;
    authorAttributions?: Array<{ displayName: string }>;
  }>;
  location?: { latitude: number; longitude: number };
  currentOpeningHours?: {
    openNow?: boolean;
    nextOpenTime?: string;
    nextCloseTime?: string;
    /** 今日から7日分の営業時間(祝日・臨時休業込み)。日付つき。close がなければ24時間営業 */
    periods?: Array<{ open?: PeriodPoint; close?: PeriodPoint }>;
  };
  websiteUri?: string;
  // ここから下は extraFields で頼んだときだけ入る(料金区分が Enterprise + Atmosphere に上がる)
  /** 口コミ(最大5件) */
  reviews?: Array<{
    text?: { text?: string };
    originalText?: { text?: string };
  }>;
  /** 朝食・ランチを出しているか(Google に情報がなければ入らない) */
  servesBreakfast?: boolean;
  servesLunch?: boolean;
  /** デートの判定用(Google に情報がなければ入らない) */
  editorialSummary?: { text?: string };
  reservable?: boolean;
  outdoorSeating?: boolean;
  servesWine?: boolean;
  servesCoffee?: boolean;
  /** 主な種類以外も含めた、すべての種類(例: 牛丼チェーンは主な種類が和食店で、ここに fast_food_restaurant) */
  types?: string[];
  /** 飲みの判定用 */
  servesBeer?: boolean;
  servesCocktails?: boolean;
  goodForGroups?: boolean;
  /** 口コミの件数 */
  userRatingCount?: number;
  /** 家族・こどもの判定用(Google に情報がなければ入らない) */
  goodForChildren?: boolean;
  menuForChildren?: boolean;
  servesDessert?: boolean;
  /**
   * Google が口コミ全体を AI でまとめた文章(ひとことタグの材料。画面には出さない)。
   * 料金区分は reviews と同じ Enterprise + Atmosphere
   */
  reviewSummary?: { text?: { text?: string } };
  /** 支払い方法。acceptsCashOnly が true なら現金のみ(ひとことタグの「現金のみ」) */
  paymentOptions?: {
    acceptsCreditCards?: boolean;
    acceptsDebitCards?: boolean;
    acceptsCashOnly?: boolean;
    acceptsNfc?: boolean;
  };
  /** 店内で食べられるか(false = テイクアウト・宅配だけの店) */
  dineIn?: boolean;
  takeout?: boolean;
  restroom?: boolean;
  parkingOptions?: {
    freeParkingLot?: boolean;
    paidParkingLot?: boolean;
    freeStreetParking?: boolean;
    paidStreetParking?: boolean;
    valetParking?: boolean;
    freeGarageParking?: boolean;
    paidGarageParking?: boolean;
  };
  /** いつもの営業時間。day は 0 = 日曜。close がなければ24時間営業 */
  regularOpeningHours?: {
    periods?: Array<{
      open?: { day: number; hour?: number; minute?: number };
      close?: { day: number; hour?: number; minute?: number };
    }>;
  };
}

/**
 * 検索で追加で取る項目(例: "reviews", "servesBreakfast", "regularOpeningHours.periods")。
 * どれも Enterprise + Atmosphere 区分なので、料金は1,000回あたり $35 → $40 に上がる。
 */
export type ExtraPlaceField =
  | "reviews"
  | "servesBreakfast"
  | "servesLunch"
  | "regularOpeningHours.periods"
  | "editorialSummary"
  | "reservable"
  | "outdoorSeating"
  | "servesWine"
  | "servesCoffee"
  | "servesBeer"
  | "servesCocktails"
  | "goodForGroups"
  | "userRatingCount"
  | "types"
  | "goodForChildren"
  | "menuForChildren"
  | "servesDessert"
  | "dineIn"
  | "takeout"
  | "restroom"
  | "parkingOptions"
  | "paymentOptions"
  | "reviewSummary";

/**
 * ひとことタグ(@/lib/meshi/store-tags)の材料にする項目。お店を探すときに一緒に取る
 * (検索の回数は増えない。料金区分は Enterprise + Atmosphere)。
 */
export const TAG_FIELDS: ExtraPlaceField[] = [
  "reviews",
  "editorialSummary",
  "paymentOptions",
  "servesBeer",
  "servesWine",
  "servesDessert",
  "menuForChildren",
  "goodForGroups",
  "reservable",
  // 口コミ5件より多くの口コミをもとにしたまとめ(名物が書かれていることが多い)
  "reviewSummary",
];

/** 足す項目を、重ならないようにまとめる。 */
export function withTagFields(fields: ExtraPlaceField[] = []): ExtraPlaceField[] {
  return [...new Set([...fields, ...TAG_FIELDS])];
}

function extraMask(extraFields: ExtraPlaceField[]): string {
  return extraFields.map((f) => `,places.${f}`).join("");
}

interface PeriodPoint {
  day: number;
  hour?: number;
  minute?: number;
  date?: { year: number; month: number; day: number };
}

/** 営業時間の日付と時刻(日本時間)を、時刻の数値(ms)に。日付がなければ null。 */
function pointTime(p: PeriodPoint | undefined): number | null {
  if (!p?.date) return null;
  const { year, month, day } = p.date;
  return Date.UTC(year, month - 1, day, p.hour ?? 0, p.minute ?? 0) - 9 * 60 * 60 * 1000;
}

/**
 * 開いているか・次に開く/閉まる時刻を、今週の営業時間(periods)からアプリで計算し直す。
 * Google の openNow は検索の種類によって判断がずれることがあり(夜中・日付をまたぐ営業など)、
 * どの検索で見つけた店も同じ基準で判断するため。営業時間がなければ Google の値のまま。
 */
function withOwnOpenStatus(place: RawPlace, now: number): RawPlace {
  const hours = place.currentOpeningHours;
  const periods = hours?.periods;
  if (!hours || !periods || periods.length === 0) return place;
  // close がない = 24時間営業
  if (periods.some((p) => p.open && !p.close)) {
    return {
      ...place,
      currentOpeningHours: {
        ...hours,
        openNow: true,
        nextOpenTime: undefined,
        nextCloseTime: undefined,
      },
    };
  }
  const spans = periods
    .map((p) => ({ open: pointTime(p.open), close: pointTime(p.close) }))
    .filter((s): s is { open: number; close: number } => s.open !== null && s.close !== null)
    .sort((a, b) => a.open - b.open);
  if (spans.length === 0) return place;

  const current = spans.find((s) => s.open <= now && now < s.close);
  if (current) {
    // 「〜23:59」「0:00〜」のように続けて開いている営業時間は1つにつなげる
    let close = current.close;
    for (const s of spans) if (s.open <= close && s.close > close) close = s.close;
    return {
      ...place,
      currentOpeningHours: {
        ...hours,
        openNow: true,
        nextOpenTime: undefined,
        nextCloseTime: new Date(close).toISOString(),
      },
    };
  }
  const next = spans.find((s) => s.open > now);
  return {
    ...place,
    currentOpeningHours: {
      ...hours,
      openNow: false,
      nextOpenTime: next ? new Date(next.open).toISOString() : undefined,
      nextCloseTime: undefined,
    },
  };
}

function getApiKey(): string {
  const apiKey = process.env.GOOGLE_MAPS_SERVER_API_KEY;
  if (!apiKey) {
    throw new Error("GOOGLE_MAPS_SERVER_API_KEY is not set");
  }
  return apiKey;
}

function isUsable(place: RawPlace): boolean {
  return (
    (place.photos?.length ?? 0) > 0 &&
    place.location != null &&
    !NON_RESTAURANT_PRIMARY_TYPES.has(place.primaryType ?? "")
  );
}

/** null = open now, ISO string = opens within OPENS_SOON_MS, undefined = neither (drop it). */
export function opensAtFor(place: RawPlace, now: number = Date.now()): string | null | undefined {
  const hours = place.currentOpeningHours;
  if (hours?.openNow === true) return null;
  const next = hours?.nextOpenTime;
  if (next && Date.parse(next) - now <= OPENS_SOON_MS) return next;
  return undefined;
}

/** searchNearby / searchText return at most this many places per call. */
const MAX_RESULTS = 20;

/**
 * Places API (New) searchNearby. Returns only restaurants that are open now or
 * open within the hour, have at least one photo, and aren't hotels/malls —
 * everything else is filtered out here so downstream code (Routes lookup,
 * Store mapping) never sees an unusable place.
 *
 * Google returns the 20 most popular places in the circle, not all of them.
 * `saturated` = it hit that cap, so there are more places than we got.
 */
export async function searchNearbyRestaurants(
  lat: number,
  lng: number,
  radiusMeters: number,
  /**
   * Grill me で気分から選んだ種類(最大50)。店の「主な種類」で一致させる(サブの種類まで
   * 見ると、和食も持つ家系ラーメンが「さっぱり」に混ざるため)。指定しなければ飲食店全部。
   */
  primaryTypes?: string[],
  /** 追加で取る項目(口コミ・朝食ありなど) */
  extraFields: ExtraPlaceField[] = [],
  /**
   * どの20件を返してもらうか。POPULARITY = 人気順(昼に向く)、DISTANCE = 近い順
   * (夜など、人気店が閉まっていても近くの開いている店がこぼれにくい)。
   */
  rankPreference: "POPULARITY" | "DISTANCE" = "POPULARITY",
  /**
   * 返さないでほしい「主な種類」。「和食店」で探すと寿司屋・ラーメン屋など「和食店の仲間」も
   * 返ってきて20件の枠が埋まるので、Google の側で外してもらう
   */
  excludedPrimaryTypes?: string[],
): Promise<{ places: RawPlace[]; saturated: boolean }> {
  const apiKey = getApiKey();

  const res = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": SEARCH_FIELD_MASK + extraMask(extraFields),
    },
    body: JSON.stringify({
      ...(primaryTypes
        ? { includedPrimaryTypes: primaryTypes }
        : { includedTypes: ["restaurant"] }),
      ...(excludedPrimaryTypes?.length ? { excludedPrimaryTypes } : {}),
      maxResultCount: MAX_RESULTS,
      rankPreference,
      languageCode: "ja",
      locationRestriction: {
        circle: {
          center: { latitude: lat, longitude: lng },
          radius: radiusMeters,
        },
      },
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Places API error: ${res.status}`);
  }

  const data = (await res.json()) as { places?: RawPlace[] };
  const now = Date.now();
  const places = (data.places ?? []).map((p) => withOwnOpenStatus(p, now));

  return {
    places: places.filter((place) => isUsable(place) && opensAtFor(place, now) !== undefined),
    saturated: places.length >= MAX_RESULTS,
  };
}

/**
 * 種類(主な種類)で近くの場所を探し、場所の ID と位置だけを返す(営業中かどうかは見ない)。
 * デートの「近くに2軒目のバーがあるか」を数えるため。取る項目が少ないので、ふつうの検索より
 * 安い料金区分(Nearby Search Pro)で済む。人気順に最大20件。
 */
export async function searchNearbyLocations(
  lat: number,
  lng: number,
  radiusMeters: number,
  primaryTypes: string[],
): Promise<{ id: string; lat: number; lng: number }[]> {
  const res = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": getApiKey(),
      "X-Goog-FieldMask": "places.id,places.location",
    },
    body: JSON.stringify({
      includedPrimaryTypes: primaryTypes,
      maxResultCount: MAX_RESULTS,
      locationRestriction: {
        circle: { center: { latitude: lat, longitude: lng }, radius: radiusMeters },
      },
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Places API (locations) error: ${res.status}`);
  const data = (await res.json()) as { places?: { id: string; location?: RawPlace["location"] }[] };
  return (data.places ?? [])
    .filter((p) => p.location)
    .map((p) => ({ id: p.id, lat: p.location!.latitude, lng: p.location!.longitude }));
}

/** Rough meters per degree, for the search rectangle around the circle. */
const METERS_PER_DEGREE_LAT = 111_320;

/**
 * Places API (New) searchText with openNow: up to 20 restaurants *open right now*,
 * nearest first, so closed places can't use up the 20-result cap the way they do
 * in searchNearby. Text Search only takes a rectangle, so places outside the
 * circle are dropped here. Pass the previous call's `nextPageToken` for the next
 * 20 (the rest of the request must stay the same).
 */
export async function searchOpenRestaurantsByText(
  lat: number,
  lng: number,
  radiusMeters: number,
  pageToken?: string,
  /**
   * Grill me で気分から作った検索語(例: "さっぱり 和食")。指定すると種類で絞らず、
   * Google マップの検索窓と同じように言葉の近さで選んでもらう。
   */
  query?: string,
  /** 追加で取る項目(Grill me の外せない条件なら口コミ、モーニングなら朝食ありと営業時間) */
  extraFields: ExtraPlaceField[] = [],
): Promise<{ places: RawPlace[]; nextPageToken?: string }> {
  const apiKey = getApiKey();
  const dLat = radiusMeters / METERS_PER_DEGREE_LAT;
  const dLng = radiusMeters / (METERS_PER_DEGREE_LAT * Math.cos((lat * Math.PI) / 180));

  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": `${SEARCH_FIELD_MASK},nextPageToken${extraMask(extraFields)}`,
    },
    body: JSON.stringify({
      ...(query
        ? { textQuery: query, rankPreference: "RELEVANCE" }
        : {
            textQuery: "レストラン",
            includedType: "restaurant",
            strictTypeFiltering: true,
            rankPreference: "DISTANCE",
          }),
      openNow: true,
      pageSize: MAX_RESULTS,
      languageCode: "ja",
      locationRestriction: {
        rectangle: {
          low: { latitude: lat - dLat, longitude: lng - dLng },
          high: { latitude: lat + dLat, longitude: lng + dLng },
        },
      },
      ...(pageToken ? { pageToken } : {}),
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Places API (text) error: ${res.status}`);
  }

  const data = (await res.json()) as {
    places?: RawPlace[];
    nextPageToken?: string;
  };
  const now = Date.now();
  const places = (data.places ?? [])
    .map((p) => withOwnOpenStatus(p, now))
    .filter(
      (place) =>
        isUsable(place) &&
        opensAtFor(place, now) !== undefined &&
        straightDistance(
          { lat, lng },
          { lat: place.location!.latitude, lng: place.location!.longitude },
        ) <= radiusMeters,
    );
  return { places, nextPageToken: data.nextPageToken };
}

/**
 * Places API (New) Place Details, for stores saved in the favorites / like
 * history that aren't in the current search. Google's terms only allow us to
 * keep place IDs, so the rest has to be fetched again. Places that no longer
 * exist (or can't be shown) come back as null.
 */
export async function getPlaceDetails(placeId: string): Promise<RawPlace | null> {
  const apiKey = getApiKey();
  const res = await fetch(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=ja`,
    {
      headers: {
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": DETAILS_FIELD_MASK,
      },
      cache: "no-store",
    },
  );
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) {
    throw new Error(`Places API error: ${res.status}`);
  }
  const place = withOwnOpenStatus((await res.json()) as RawPlace, Date.now());
  return place.photos?.length && place.location ? place : null;
}
