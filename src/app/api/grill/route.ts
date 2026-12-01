import { NextResponse } from "next/server";
import { z } from "zod";
import {
  GeminiBlockedError,
  GeminiBusyError,
  GeminiNoKeyError,
  generateJson,
  type GeminiContent,
} from "@/lib/ai/gemini";
import {
  GRILL_CHOICE_MAX,
  GRILL_MAX_QUESTIONS,
  GRILL_MESSAGE_MAX,
  GRILL_PLACE_TYPE_KEYS,
  GRILL_PLACE_TYPES,
  type GrillMessage,
  type GrillReply,
} from "@/lib/meshi/grill";

/**
 * Grill me の会話。これまでの発言を受け取り、AI の次の質問か、決まった条件を返す。
 * AI に任せるのは「気分を条件に置き換える」ところだけで、お店は必ず Google から取る
 * (/api/stores/grill)。AI がお店の名前を作ってしまうことはない。
 *
 * AI は Google の Gemini(@/lib/ai/gemini)。
 */
const TYPE_LIST = Object.entries(GRILL_PLACE_TYPES)
  .map(([key, label]) => `- ${key}: ${label}`)
  .join("\n");

// 毎回同じ文面にして、AI 側のキャッシュが効くようにする(日付などは入れない)。
const SYSTEM_PROMPT = `あなたは飲食店選びアプリ「直観メシ」の Grill me 機能の聞き役です。
ユーザーは今から近くの飲食店に行こうとしています。短い質問を重ねて今の気分を聞き出し、
お店を探す条件に置き換えてください。

# 会話のしかた
- 最初の「今どんな気分？」はアプリがすでに聞いています。ユーザーの答えから始めてください。
- 質問は1回に1つだけ。1〜2文で、気軽な口調で。
- 質問には、ボタンで選べる答えの候補を choices に2〜4個つけてください(それぞれ${GRILL_CHOICE_MAX}文字以内の短い言葉。例:「冷たい」「温かい」「どっちでも」)。ユーザーは候補を押すか、自由に入力して答えます。
- 最初の気分の質問には、アプリが用意した候補(さっぱり・がっつり・甘いもの など)をユーザーが押して答えることもあります。
- 気分がはっきりしたら、それ以上は聞かずに条件を決めてください。質問は多くても${GRILL_MAX_QUESTIONS}回までです。
- 「なんでも」「おまかせ」と言われたら、それまでの会話から決めてください。
- 実在するお店の名前は絶対に出さないでください。お店はアプリが Google で探します。
- 飲食店選びと関係のない話には乗らず、気分の話に戻してください。

# 条件の決め方
- moods: ユーザーの気分を表す短い言葉(1〜4個、例: 「さっぱり」「おしゃれ」「甘いもの」)。
- types: 下の一覧から、気分に合うお店の種類を3〜12個。複数の気分が混ざっていれば、それぞれに合う種類を合わせて選ぶ。
- keyword: Google マップの検索窓に打つような日本語の検索語(2〜4語、地名は入れない。例: 「さっぱり 和食 そば」「おしゃれ カフェ」)。
- mustHave: 「食べ放題」「飲み放題」「個室」「テイクアウト」「子連れOK」のように、お店の種類では分からず、
  これがないお店は候補にならない条件をユーザーが言ったら、その条件を短い言葉1つで(例: 「食べ放題」)。
  そのときは keyword にもその言葉を必ず入れる(例: 「食べ放題 焼肉」)。
  「さっぱり」「おしゃれ」のようなゆるい気分だけなら空文字 ""。
- maxPriceTier: 予算の上限。"1" = 〜2,000円、"2" = 〜3,000円、"3" = 〜6,000円、"none" = 上限なし。予算の話が出なければ "none"。

# お店の種類の一覧
${TYPE_LIST}

# 返事の形
- まだ質問するとき: done = false、text に質問、choices に答えの候補、conditions = null。
- 条件が決まったとき: done = true、text に「こんな感じで探します！」のような一言、choices = []、conditions に条件。`;

const ReplySchema = z.object({
  text: z.string(),
  choices: z.array(z.string()),
  done: z.boolean(),
  conditions: z
    .object({
      moods: z.array(z.string()),
      types: z.array(z.enum(GRILL_PLACE_TYPE_KEYS)),
      keyword: z.string(),
      mustHave: z.string(),
      maxPriceTier: z.enum(["1", "2", "3", "none"]),
    })
    .nullable(),
});

/** Gemini に「この形の JSON で返して」と伝えるための形(ReplySchema と同じ中身)。 */
const GEMINI_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    text: { type: "STRING" },
    choices: { type: "ARRAY", items: { type: "STRING" } },
    done: { type: "BOOLEAN" },
    conditions: {
      type: "OBJECT",
      nullable: true,
      properties: {
        moods: { type: "ARRAY", items: { type: "STRING" } },
        types: {
          type: "ARRAY",
          items: { type: "STRING", enum: GRILL_PLACE_TYPE_KEYS },
        },
        keyword: { type: "STRING" },
        mustHave: { type: "STRING" },
        maxPriceTier: { type: "STRING", enum: ["1", "2", "3", "none"] },
      },
      required: ["moods", "types", "keyword", "mustHave", "maxPriceTier"],
    },
  },
  required: ["text", "choices", "done", "conditions"],
  propertyOrdering: ["text", "choices", "done", "conditions"],
};

const TIER = { "1": 1, "2": 2, "3": 3, none: null } as const;

function isGrillMessage(v: unknown): v is GrillMessage {
  const m = v as GrillMessage;
  return (
    (m?.role === "user" || m?.role === "assistant") &&
    typeof m.text === "string" &&
    m.text.trim().length > 0 &&
    m.text.length <= GRILL_MESSAGE_MAX * 2
  );
}

export async function POST(request: Request) {
  let body: { messages?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid request body" }, { status: 400 });
  }
  const raw = Array.isArray(body.messages) ? body.messages : [];
  // 最初の「今どんな気分？」はアプリの決まり文句なので送らない(会話はユーザーから始まる)。
  const firstUser = raw.findIndex((m) => (m as GrillMessage)?.role === "user");
  const history = firstUser === -1 ? [] : raw.slice(firstUser);
  if (history.length === 0 || !history.every(isGrillMessage)) {
    return NextResponse.json({ error: "invalid messages" }, { status: 400 });
  }
  const last = history[history.length - 1];
  if (last.role !== "user" || last.text.length > GRILL_MESSAGE_MAX) {
    return NextResponse.json({ error: "invalid messages" }, { status: 400 });
  }
  const asked = history.filter((m) => m.role === "assistant").length;
  // 条件が出たあとの言い直しも少しは受ける(そのときは上限扱いで、すぐ条件を出し直す)
  if (asked > GRILL_MAX_QUESTIONS + 3) {
    return NextResponse.json({ error: "too many turns" }, { status: 400 });
  }

  // Gemini では AI の発言の役名が "model" になる。
  const contents: GeminiContent[] = history.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.text }],
  }));
  // 質問の上限まで来たら、この返事で必ず条件を決めてもらう。
  const systemText =
    asked >= GRILL_MAX_QUESTIONS
      ? `${SYSTEM_PROMPT}

# 今回の返事
質問の回数の上限に達しました。これ以上は質問せず、今ある情報で条件を決めてください(done = true)。`
      : SYSTEM_PROMPT;

  const refusal: GrillReply = {
    text: "ごめんなさい、うまく答えられませんでした。食べたいものの気分を、別の言葉で教えてください。",
    choices: [],
    done: false,
    conditions: null,
  };

  try {
    const json = await generateJson({
      label: "api/grill",
      system: systemText,
      contents,
      schema: GEMINI_RESPONSE_SCHEMA,
    });
    const result = ReplySchema.safeParse(json);
    const parsed = result.success ? result.data : null;
    if (!parsed || (parsed.done && !parsed.conditions)) {
      throw new Error("unexpected reply");
    }

    const c = parsed.conditions;
    const reply: GrillReply = {
      text: parsed.text,
      // 条件が決まったあとは候補を出さない。長すぎる・空・重なる候補は外す
      choices: parsed.done
        ? []
        : [...new Set(parsed.choices.map((c) => c.trim()))]
            .filter((c) => c.length > 0 && c.length <= GRILL_CHOICE_MAX)
            .slice(0, 4),
      done: parsed.done,
      conditions:
        parsed.done && c
          ? {
              moods: c.moods.slice(0, 4),
              // 種類は Google の上限(50)より十分少なく、重なりを除いて渡す
              types: [...new Set(c.types)].slice(0, 20),
              keyword: c.keyword.slice(0, 40),
              // 言葉がなければ言葉だけでは探せないので、ゆるい探し方にする
              mustHave:
                c.mustHave.trim() && c.keyword.trim() ? c.mustHave.trim().slice(0, 12) : null,
              maxPriceTier: TIER[c.maxPriceTier],
            }
          : null,
    };
    return NextResponse.json(reply);
  } catch (err) {
    if (err instanceof GeminiNoKeyError) {
      return NextResponse.json({ error: "AI の鍵(GEMINI_API_KEY)が未設定です" }, { status: 503 });
    }
    if (err instanceof GeminiBusyError) {
      return NextResponse.json({ error: "混み合っています" }, { status: 429 });
    }
    // 安全のためのブロックなどで答えが出なかったときは、言い直してもらう
    if (err instanceof GeminiBlockedError) return NextResponse.json(refusal);
    console.error("[api/grill]", err);
    return NextResponse.json({ error: "failed to talk to AI" }, { status: 502 });
  }
}
