import localFood from "../../../data/local-food.json";

/**
 * 都道府県の名物の一覧(data/local-food.json。表計算ソフトで編集する元の表は data/local-food.csv で、
 * node scripts/build-local-food.mjs で変換する)から、
 * 「地元」ボタンで探す名物を選ぶ。
 */
export interface LocalDish {
  id: string;
  name: string;
  category: string;
  /** 県内の地域(「全域」は県全体) */
  areas: string[];
  availability: "high" | "medium" | "low";
  searchKeywords: string[];
  /** 旬の月(null は通年) */
  seasonMonths: number[] | null;
  /** 一覧で「要確認」になっている(確認できるまで使わない) */
  needsReview: boolean;
}

interface LocalFoodData {
  version: string;
  prefectures: { code: string; name: string; dishes: LocalDish[] }[];
}

/** 都道府県名 → 名物 */
const PREFECTURES = new Map(
  (localFood as unknown as LocalFoodData).prefectures.map((p) => [p.name, p.dishes]),
);

/** 1回で探す名物の数の上限(名物の数だけ Text Search を呼ぶので、料金のため3品まで)。 */
export const MAX_LOCAL_DISHES = 3;

/**
 * 名物の地域に、今いる市区町村が入っているか。
 * 地域の書き方は「福井市」「小浜」「坂井(三国)」「大阪市(新世界)」「中央区(月島)」などなので、
 * かっこの外と中をそれぞれ市区町村名の頭と比べる(「小浜」→「小浜市」、「大阪市」→「大阪市北区」)。
 * 1文字の地域(「津」「関」)は、「津市」のように市・町・村まで一致したときだけ(「大津市」「関ケ原町」を外す)。
 */
export function areaMatchesCity(area: string, city: string): boolean {
  return area
    .split(/[()（）]/)
    .map((t) => t.trim())
    .filter((t) => t && t !== "全域")
    .some((t) =>
      t.length === 1 ? ["市", "町", "村"].some((s) => city === t + s) : city.startsWith(t),
    );
}

/**
 * 今いる都道府県の名物から、探すものを選ぶ。
 * 1. 店での食べやすさが「低」のもの・「要確認」のものは外す
 * 2. 旬の月があるものは、今月が入っているときだけ
 * 3. 地域の合い方で「今いる市区町村が入っている」→「県全域」→「ほかの地域だけ」の順に並べ、
 *    同じ段階の中では食べやすさ「高」→「中」の順で、最大3品
 *    (札幌で「旭川ラーメン」、新宿で「月島のもんじゃ」のような、別の地域の名物が先に来ないように)
 * データにない都道府県なら空。month は 1〜12。
 */
export function pickLocalDishes(prefecture: string, city: string, month: number): LocalDish[] {
  const dishes = PREFECTURES.get(prefecture) ?? [];
  const areaRank = (d: LocalDish) =>
    d.areas.some((a) => areaMatchesCity(a, city)) ? 2 : d.areas.includes("全域") ? 1 : 0;
  const rank = (d: LocalDish) => areaRank(d) * 2 + (d.availability === "high" ? 1 : 0);
  return dishes
    .filter((d) => d.availability !== "low" && !d.needsReview)
    .filter((d) => d.seasonMonths === null || d.seasonMonths.includes(month))
    .map((d, i) => ({ d, i, r: rank(d) }))
    .sort((a, b) => b.r - a.r || a.i - b.i)
    .slice(0, MAX_LOCAL_DISHES)
    .map(({ d }) => d);
}

/**
 * お店の名前・説明・口コミに、名物の言葉が入っているか(「確認済み」にする)。
 * 「小樽 寿司」のように空白で区切った言葉は、全部が入っているときだけ。
 */
export function mentionsDish(dish: LocalDish, text: string): boolean {
  const normalized = text.replace(/\s+/g, "");
  return [dish.name, ...dish.searchKeywords].some((k) =>
    k
      .split(/\s+/)
      .filter(Boolean)
      .every((w) => normalized.includes(w)),
  );
}

/**
 * ひとことタグの名物・売り: 今いる都道府県の名物の言葉(searchKeywords)が、店名・お店の説明・
 * 口コミのまとめ・口コミ2件以上のどれかに入っていれば、その名物名を返す(AI の名物・売りより優先する)。
 * 当てはまる名物が複数あるときは、いちばんよく出てくるもの(店名 > 説明 > 口コミの件数)。
 * (そば屋の口コミに「ソースカツ丼とのセット」が出てきても、そば屋の名物はおろしそばにするため)
 * 「要確認」の名物は使わない。見つからなければ null。
 */
export function localSpecialty(
  prefecture: string,
  store: {
    name: string;
    editorialSummary: string | null;
    reviewSummary: string | null;
    reviews: string[];
  },
): string | null {
  const dishes = (PREFECTURES.get(prefecture) ?? []).filter((d) => !d.needsReview);
  let best: { name: string; score: number } | null = null;
  for (const dish of dishes) {
    const has = (text: string) => {
      const normalized = text.replace(/\s+/g, "");
      return dish.searchKeywords.some((k) =>
        k
          .split(/\s+/)
          .filter(Boolean)
          .every((w) => normalized.includes(w)),
      );
    };
    const reviewHits = store.reviews.filter(has).length;
    const inName = has(store.name);
    // お店の説明と、Google の口コミのまとめは同じ扱い
    const inSummary =
      (!!store.editorialSummary && has(store.editorialSummary)) ||
      (!!store.reviewSummary && has(store.reviewSummary));
    if (!inName && !inSummary && reviewHits < 2) continue;
    const score = (inName ? 100 : 0) + (inSummary ? 50 : 0) + reviewHits;
    if (!best || score > best.score) best = { name: dish.name, score };
  }
  return best?.name ?? null;
}
