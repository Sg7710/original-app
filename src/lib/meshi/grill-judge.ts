import { z } from "zod";
import { generateJson } from "@/lib/ai/gemini";
import type { RawPlace } from "@/lib/google/places";

/** 1店あたり AI に読ませる口コミの数と、1件の長さ(長文で時間と量がふくらまないように)。 */
const REVIEWS_PER_PLACE = 5;
const REVIEW_CHARS = 300;

const SYSTEM_PROMPT = `あなたは飲食店選びアプリ「直観メシ」で、お店がユーザーの条件に当てはまるかを判定する係です。
お店ごとに、店名・種類・Google の口コミ(最大5件)が渡されます。

# 判定のしかた
- 店名か口コミに、その条件を今もやっている・やっていたとはっきり分かる記述があるときだけ match = true。
  例: 条件「食べ放題」→「90分食べ放題コースで…」「食べ放題プランがお得」なら true。
- 「食べ放題じゃないけど満足」「食べ放題をやめてしまった」のように、ないと分かる記述なら false。
- 記述がない・あいまいなら false(推測で true にしない)。
- 食べ放題・飲み放題は、お店の主役の料理・お酒が対象のときだけ true(焼肉食べ放題、しゃぶしゃぶ食べ放題、
  ケーキバイキング、ランチビュッフェ など)。ご飯・味噌汁・キャベツ・漬物・パン・スープ・サラダバー・
  ドリンクバーのような、付け合わせのおかわり自由や「〇〇食べ放題」が脇役のものは false。
- 言い換えも認める(食べ放題 ⇔ バイキング・ビュッフェ・オーダーバイキング、飲み放題 ⇔ 飲みホ など)。
- 渡されたすべてのお店について、id ごとに1つずつ答えてください。

# 答え方
1. evidence: 店名・口コミから、条件に関係する記述を短く書き出す(例: 「イカの塩辛が食べ放題」「焼肉90分食べ放題コース」)。なければ「なし」。
2. target: その記述で、何が対象か(例: 「塩辛」「焼肉」)。なければ「なし」。
3. match: target がお店の主役の料理・お酒なら true。付け合わせ・おかわり自由・なしなら false。`;

const JudgeSchema = z.object({
  results: z.array(
    z.object({ id: z.string(), evidence: z.string(), target: z.string(), match: z.boolean() }),
  ),
});

const GEMINI_SCHEMA = {
  type: "OBJECT",
  properties: {
    results: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          id: { type: "STRING" },
          evidence: { type: "STRING" },
          target: { type: "STRING" },
          match: { type: "BOOLEAN" },
        },
        required: ["id", "evidence", "target", "match"],
        // 書き出してから判断させる(この順で答えると、軽いモデルでも判断が正確になる)
        propertyOrdering: ["id", "evidence", "target", "match"],
      },
    },
  },
  required: ["results"],
};

/** AI に聞けなかったときの、言葉そのものでの判定に使う言い換え。 */
const SYNONYMS: Record<string, string[]> = {
  食べ放題: ["食べ放題", "バイキング", "ビュッフェ", "ブッフェ"],
  飲み放題: ["飲み放題", "飲みホ"],
  ビュッフェ: ["ビュッフェ", "ブッフェ", "バイキング", "食べ放題"],
  バイキング: ["バイキング", "ビュッフェ", "ブッフェ", "食べ放題"],
};

function reviewTexts(p: RawPlace): string[] {
  return (p.reviews ?? [])
    .slice(0, REVIEWS_PER_PLACE)
    .map((r) => (r.originalText?.text ?? r.text?.text ?? "").replace(/\s+/g, " ").trim())
    .filter((t) => t.length > 0);
}

/**
 * AI に聞けなかったときの代わり: 店名か口コミに条件の言葉(と言い換え)がそのまま入っている店。
 * 「食べ放題じゃない」のような否定は見分けられないが、関係ない店はまず残らない。
 */
function matchByWords(mustHave: string, places: RawPlace[]): Set<string> {
  const words = SYNONYMS[mustHave] ?? [mustHave];
  const matched = new Set<string>();
  for (const p of places) {
    const text = [p.displayName?.text ?? "", ...reviewTexts(p)].join(" ");
    if (words.some((w) => text.includes(w))) matched.add(p.id);
  }
  return matched;
}

/**
 * お店の口コミを AI に読ませて、外せない条件(mustHave、例: 「食べ放題」)に当てはまる店の id を返す。
 * AI に聞けなかったとき(混雑など)は、店名・口コミに言葉そのものが入っている店で代わりに判定する。
 */
export async function placesMatchingMustHave(
  mustHave: string,
  places: RawPlace[],
): Promise<Set<string>> {
  if (places.length === 0) return new Set();
  // id は長いので、AI には短い番号で渡す
  const listed = places.map((p, i) => {
    const reviews = reviewTexts(p).map((t) => `  - ${t.slice(0, REVIEW_CHARS)}`);
    return [
      `## id: s${i}`,
      `店名: ${p.displayName?.text ?? "(不明)"}`,
      `種類: ${p.primaryTypeDisplayName?.text ?? p.primaryType ?? "(不明)"}`,
      "口コミ:",
      ...(reviews.length > 0 ? reviews : ["  (なし)"]),
    ].join("\n");
  });

  try {
    const json = await generateJson({
      label: "grill-judge",
      system: SYSTEM_PROMPT,
      contents: [
        {
          role: "user",
          parts: [{ text: `# 条件\n${mustHave}\n\n# お店\n${listed.join("\n\n")}` }],
        },
      ],
      schema: GEMINI_SCHEMA,
      maxOutputTokens: 4000,
      timeoutMs: 20_000,
    });
    const parsed = JudgeSchema.safeParse(json);
    if (!parsed.success) throw new Error("unexpected judge reply");
    const matched = new Set<string>();
    for (const r of parsed.data.results) {
      const index = Number(r.id.replace(/^s/, ""));
      if (r.match && Number.isInteger(index) && places[index]) matched.add(places[index].id);
    }
    return matched;
  } catch (err) {
    const matched = matchByWords(mustHave, places);
    console.error(
      `[grill-judge] AI could not judge, matched ${matched.size} by words instead`,
      err,
    );
    return matched;
  }
}
