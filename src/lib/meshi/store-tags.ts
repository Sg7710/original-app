import { z } from "zod";
import type { StoreTagInput, StoreTags } from "@/types/store";

/**
 * お店のひとことタグ: スワイプのカードの店名の下に出す、その店ならではの特徴。
 * - specialty(名物・売り): AI の自由記述(8文字以内・1つ)。地元の名物と照合できたら、そちらを優先
 * - experience(体験)・atmosphere(雰囲気・席)・caution(注意): AI が下の一覧から選ぶ
 * - 「現金のみ」: Google の支払い方法からコードで付ける(AI は使わない)
 * AI の呼び出しは /api/stores/tags、裏で取って覚えておくのは @/hooks/useStoreTags。
 * ここは AI の答えの確かめと、表示のしかた(サーバーと画面の両方で使う)。
 */

export const EXPERIENCE_TAGS = [
  "回転レーン",
  "食べ放題",
  "飲み放題",
  "ドリンクバー",
  "サラダバー",
  "目の前で調理",
  "自分で焼く",
  "自分で作る",
] as const;

export const ATMOSPHERE_TAGS = [
  "個室",
  "座敷",
  "掘りごたつ",
  "ソファ席",
  "窓際席",
  "古民家",
  "静か",
  "にぎやか",
  "一人でも入りやすい",
  "大人数OK",
] as const;

export const CAUTION_TAGS = ["行列あり"] as const;

/** 現金のみ(コードで付ける注意タグ) */
export const CASH_ONLY_TAG = "現金のみ";

const SPECIALTY_MAX_CHARS = 8;
/** 名物・売りに書かない言葉(料金・割引・特典。変わりやすいため) */
const PRICE_WORDS = ["無料", "半額", "割引", "円", "タダ"];

/** AI の返事の形(値が一覧にあるかは、このあと1つずつ確かめる) */
const RESULT = z.object({
  results: z.array(
    z.object({
      place_id: z.string(),
      specialty: z.string().nullable(),
      experience: z.array(z.string()),
      atmosphere: z.array(z.string()),
      caution: z.array(z.string()),
    }),
  ),
});

/** 一覧にある値だけを、重ならないように最大 max 個。 */
function pickListed(values: string[], list: readonly string[], max: number): string[] {
  const out: string[] = [];
  for (const v of values.map((x) => x.trim())) {
    if (list.includes(v) && !out.includes(v)) out.push(v);
  }
  return out.slice(0, max);
}

/**
 * AI の返事(JSON)を確かめ、place_id ごとのタグにする。形が違えば null。
 * 一覧にない値・8文字を超える specialty・料金の言葉が入った specialty は捨てる。
 * 「静か」と「にぎやか」が両方あれば、先に書かれた方だけ残す。
 */
export function sanitizeTagResults(json: unknown): Map<string, StoreTags> | null {
  const parsed = RESULT.safeParse(json);
  if (!parsed.success) return null;
  const out = new Map<string, StoreTags>();
  for (const r of parsed.data.results) {
    const specialty = r.specialty?.trim() || null;
    let atmosphere = pickListed(r.atmosphere, ATMOSPHERE_TAGS, 2);
    if (atmosphere.includes("静か") && atmosphere.includes("にぎやか")) {
      const first = atmosphere.find((t) => t === "静か" || t === "にぎやか");
      atmosphere = atmosphere.filter((t) => (t !== "静か" && t !== "にぎやか") || t === first);
    }
    out.set(r.place_id, {
      specialty:
        specialty &&
        specialty.length <= SPECIALTY_MAX_CHARS &&
        !PRICE_WORDS.some((w) => specialty.includes(w))
          ? specialty
          : null,
      experience: pickListed(r.experience, EXPERIENCE_TAGS, 2),
      atmosphere,
      caution: pickListed(r.caution, CAUTION_TAGS, 1),
    });
  }
  return out;
}

/**
 * 一覧から選ぶタグ(体験・雰囲気・注意)の根拠になる言葉。AI は「口コミ1件だけ」でも付けてしまう
 * ことがあるので(12/4 福井駅で「座敷」「食べ放題」)、ルールどおり「説明か口コミのまとめに
 * 書かれている」か「口コミ2件以上に出てくる」ときだけ残す。
 */
const TAG_EVIDENCE: Record<string, string[]> = {
  回転レーン: ["回転", "レーン", "流れて"],
  食べ放題: ["食べ放題", "バイキング", "ビュッフェ", "ブッフェ"],
  飲み放題: ["飲み放題"],
  ドリンクバー: ["ドリンクバー"],
  サラダバー: ["サラダバー"],
  目の前で調理: ["目の前", "カウンター越し", "ライブキッチン"],
  自分で焼く: ["自分で焼", "焼きながら", "セルフで焼", "七輪"],
  自分で作る: ["自分で作", "自分で巻", "自分で盛", "手作り体験"],
  個室: ["個室"],
  座敷: ["座敷", "小上がり", "お座敷"],
  掘りごたつ: ["掘りごたつ", "掘り炬燵", "掘りこたつ"],
  ソファ席: ["ソファ"],
  窓際席: ["窓際", "窓側", "窓から"],
  古民家: ["古民家"],
  静か: ["静か", "落ち着", "落ちつ"],
  にぎやか: ["にぎやか", "賑やか", "活気"],
  一人でも入りやすい: ["一人", "ひとり", "1人", "１人", "おひとり"],
  大人数OK: ["大人数", "団体", "宴会", "大勢"],
  行列あり: ["行列", "並ん", "並び", "待ち時間", "待ちました", "待った"],
};

/** 根拠の言葉が、説明か口コミのまとめに1回か、口コミ2件以上に出てくるタグだけ残す。 */
export function keepEvidenced(tags: StoreTags, input: StoreTagInput): StoreTags {
  const evidenced = (tag: string) => {
    const words = TAG_EVIDENCE[tag] ?? [tag];
    const has = (text: string) => words.some((w) => text.includes(w));
    if (input.editorialSummary && has(input.editorialSummary)) return true;
    if (input.reviewSummary && has(input.reviewSummary)) return true;
    return input.reviews.filter(has).length >= 2;
  };
  return {
    ...tags,
    experience: tags.experience.filter(evidenced),
    atmosphere: tags.atmosphere.filter(evidenced),
    caution: tags.caution.filter(evidenced),
  };
}

/** どの順番で良い特徴のタグを並べるか(モードごとに、優先する分類を前に出す) */
export type TagOrder = "normal" | "family" | "senior";

const ORDERS: Record<TagOrder, ("specialty" | "experience" | "atmosphere")[]> = {
  normal: ["specialty", "experience", "atmosphere"],
  // 家族ボタン・こどもモード
  family: ["experience", "atmosphere", "specialty"],
  senior: ["atmosphere", "specialty", "experience"],
};

/** 良い特徴のタグの最大数(注意タグは別に1つまで) */
export const MAX_GOOD_TAGS = 3;

/**
 * カードに出すタグ。
 * good: 良い特徴(名物・体験・雰囲気。モードの順で最大3つ)
 * caution: 注意タグ(1つまで。「現金のみ」と「行列あり」の両方があれば「現金のみ」)
 * AI のタグがまだない・失敗したとき(tags が null)も、現金のみはわかるので出す。
 */
export function displayTags(
  tags: StoreTags | null | undefined,
  cashOnly: boolean,
  order: TagOrder,
): { good: string[]; caution: string | null } {
  const good: string[] = [];
  if (tags) {
    for (const group of ORDERS[order]) {
      const values = group === "specialty" ? (tags.specialty ? [tags.specialty] : []) : tags[group];
      for (const v of values) if (!good.includes(v)) good.push(v);
    }
  }
  return {
    good: good.slice(0, MAX_GOOD_TAGS),
    caution: cashOnly ? CASH_ONLY_TAG : (tags?.caution[0] ?? null),
  };
}
