/**
 * Google の Gemini(AI Studio の鍵 GEMINI_API_KEY)に、決まった形の JSON で答えてもらう。
 * サーバー側だけで使う(鍵をブラウザに出さないため)。
 *
 * 混み合っている(503・429)ときや返事が遅いときは、次のモデルで試す。
 * モデルは GRILL_MODEL で切り替えられる(最初に聞くモデルになる)。
 *
 * 聞く順番は、速くて空いているものから(2026-12-03 に、デートと同じ量の依頼で測った結果):
 *   gemini-3.5-flash-lite … 約3秒で安定して返る
 *   gemini-3.1-flash-lite … 考える量「最小」なら約3秒(「少なめ」だと約5秒)
 *   gemini-3.5-flash      … 「混雑中(503)」がとても多く、断られるまでに約5秒かかる
 * 以前は 3.5-flash を最初に聞いていて、断られるのを待つ間に毎回5〜6秒を無駄にしていた。
 */
const MODELS = [
  process.env.GRILL_MODEL || "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
];

const GEMINI_URL = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

/** 鍵がない。 */
export class GeminiNoKeyError extends Error {}
/** どのモデルも混み合っていた・時間切れだった。 */
export class GeminiBusyError extends Error {}
/** 安全のためのブロックなどで答えが出なかった。 */
export class GeminiBlockedError extends Error {}

export interface GeminiContent {
  role: "user" | "model";
  parts: { text: string }[];
}

/** Gemini の返事のうち、使うところだけ。 */
interface GeminiResponse {
  promptFeedback?: { blockReason?: string };
  candidates?: {
    finishReason?: string;
    content?: { parts?: { text?: string }[] };
  }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
}

/**
 * system(指示)と contents(会話)を送り、schema の形の JSON を受け取る(中身の確認は呼ぶ側で)。
 * label はログに出す名前。
 */
export async function generateJson(options: {
  label: string;
  system: string;
  contents: GeminiContent[];
  /** Gemini の responseSchema(OpenAPI 形式) */
  schema: object;
  maxOutputTokens?: number;
  /** 1つのモデルを待つ長さ。これを過ぎたら次のモデルへ */
  timeoutMs?: number;
}): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new GeminiNoKeyError("GEMINI_API_KEY is not set");
  const { label, system, contents, schema, maxOutputTokens = 4000, timeoutMs = 12_000 } = options;

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents,
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: schema,
      maxOutputTokens,
      // 気分を条件に置き換える・点数をつけるといった軽い作業なので、考える量は最小にして速く返す
      thinkingConfig: { thinkingLevel: "minimal" },
    },
  });

  let res: Response | null = null;
  let model = MODELS[0];
  for (const m of MODELS) {
    model = m;
    try {
      res = await fetch(GEMINI_URL(m), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      console.warn(`[${label}] ${m} timed out or failed`, err);
      res = null;
      continue;
    }
    if (res.status !== 503 && res.status !== 429) break;
    console.warn(`[${label}] ${m} busy (${res.status}), trying next model`);
  }

  if (!res || res.status === 503 || res.status === 429) {
    throw new GeminiBusyError("all models busy");
  }
  if (!res.ok) {
    throw new Error(`Gemini error ${res.status}: ${(await res.text()).slice(0, 500)}`);
  }

  const data = (await res.json()) as GeminiResponse;
  const candidate = data.candidates?.[0];
  if (data.promptFeedback?.blockReason || candidate?.finishReason === "SAFETY") {
    throw new GeminiBlockedError("blocked");
  }
  console.info(
    `[${label}] ${model} in=${data.usageMetadata?.promptTokenCount ?? 0} out=${data.usageMetadata?.candidatesTokenCount ?? 0}`,
  );
  const text = candidate?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`reply is not JSON (finishReason: ${candidate?.finishReason})`);
  }
}
