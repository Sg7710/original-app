"use client";

import { useEffect, useRef, useState } from "react";
import type { Coords } from "@/hooks/useLocation";
import { useAccount } from "@/hooks/useAccount";
import type { Reach } from "@/lib/meshi/reach";
import type { Store } from "@/types/store";
import {
  GRILL_MESSAGE_MAX,
  GRILL_PLACE_TYPES,
  type GrillConditions,
  type GrillMessage,
} from "@/lib/meshi/grill";
import { askGrill, GrillNotReadyError } from "@/lib/meshi/grill-client";
import { fetchGrillStores } from "@/lib/meshi/deck-fetch";
import { priceLimitLabel } from "./SearchConditions";
import { GrillMeHeader } from "@/components/grill-me/GrillMeHeader";
import { AiNameRow, ChatMessage, ThinkingMessage } from "@/components/grill-me/ChatMessage";
import {
  ReplyHeading,
  ReplyModeButtons,
  type ReplyMode,
} from "@/components/grill-me/ReplyModeButtons";
import { ChoiceReplies } from "@/components/grill-me/ChoiceReplies";
import { FreeReply } from "@/components/grill-me/FreeReply";
import { useSeniorWords } from "@/hooks/useDisplayMode";
import { Furi, NoFuri } from "@/components/Furi";

/** 会話の最初の AI の発言(アプリの決まり文句で、AI には送らない)と、最初の選択肢。 */
const OPENING: GrillMessage = {
  role: "assistant",
  text: "今日はどんな気分？",
  choices: [
    "がっつり食べたい",
    "さっぱりしたい",
    "疲れを癒やしたい",
    "お酒も楽しみたい",
    "新しい味に出会いたい",
    "手早く済ませたい",
  ],
};

export interface GrillChat {
  /** 答え方。まだ選んでいなければ null(「返し方を選んでください」を出す) */
  mode: ReplyMode | null;
  messages: GrillMessage[];
  /** AI が決めた条件(まだなら null) */
  conditions: GrillConditions | null;
}

export const EMPTY_GRILL_CHAT: GrillChat = { mode: null, messages: [OPENING], conditions: null };

interface GrillTabProps {
  chat: GrillChat;
  onChatChange: (chat: GrillChat) => void;
  coords: Coords | null;
  /** いつものスワイプと同じ「移動手段＋何分」 */
  reach: Reach;
  /** 「これでスワイプ」で集めたお店。スワイプのタブに切り替わる */
  onDeck: (conditions: GrillConditions, stores: Store[], reach: Reach) => void;
}

/**
 * Grill me: AI に気分を聞かれて答えていくと、気分に合うお店だけのスワイプが作られる。
 * AI は条件(気分・お店の種類・検索語・予算)を決めるだけで、お店は Google から取る。
 * 答え方(選択肢／自分の言葉)は一度選ぶとそのまま続き、「返し方を変える」で切り替えられる。
 */
export function GrillTab({ chat, onChatChange, coords, reach, onDeck }: GrillTabProps) {
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  // 文字・ボタンを大きくする設定(大・特大)か
  const largeText = useAccount().settings.textSize !== "standard";

  // 発言が増えたら最下部へ
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [chat.messages.length, chat.conditions, thinking, error]);

  const setMode = (mode: ReplyMode | null) => onChatChange({ ...chat, mode });

  /** 押した選択肢か、入力欄の文字を返事として送る。 */
  async function answer(choice?: string) {
    const text = (choice ?? draft).trim();
    if (!text || thinking || searching) return;
    const messages: GrillMessage[] = [...chat.messages, { role: "user", text }];
    onChatChange({ ...chat, messages, conditions: null });
    if (!choice) setDraft("");
    setError(null);
    setThinking(true);
    try {
      const reply = await askGrill(messages);
      onChatChange({
        ...chat,
        messages: [
          ...messages,
          { role: "assistant", text: reply.text, choices: reply.choices ?? [] },
        ],
        conditions: reply.done ? reply.conditions : null,
      });
    } catch (err) {
      // 送れなかった発言は入力欄に戻す(会話は送る前の状態に戻す)
      onChatChange(chat);
      if (!choice) setDraft(text);
      setError(
        err instanceof GrillNotReadyError
          ? "AIの準備がまだできていません（AIの鍵が設定されていません）。"
          : "AIとうまくつながりませんでした。もう一度送ってください。",
      );
    } finally {
      setThinking(false);
    }
  }

  async function startSwipe(conditions: GrillConditions) {
    if (!coords) {
      setError("現在地が分からないため、お店を探せません。");
      return;
    }
    setSearching(true);
    setError(null);
    try {
      const data = await fetchGrillStores(coords, conditions, reach);
      onDeck(conditions, data.stores, data.reach);
    } catch {
      setError("お店を探せませんでした。もう一度お試しください。");
    } finally {
      setSearching(false);
    }
  }

  function restart() {
    onChatChange(EMPTY_GRILL_CHAT);
    setDraft("");
    setError(null);
  }

  // 選択肢は、最後の発言が AI の質問のときだけ、その質問のものを出す。
  // 答えたら(最後の発言が自分になったら)消え、次の質問が来たらその選択肢が出る
  const last = chat.messages[chat.messages.length - 1];
  const choices = last?.role === "assistant" ? (last.choices ?? []) : [];
  const started = chat.messages.length > 1;

  let panel: React.ReactNode;
  if (thinking) {
    // AI が考えている間は、選択肢も入力欄も出さない(「考えています…」の吹き出しだけ)
    panel = null;
  } else if (chat.conditions) {
    panel = (
      <FreeReply
        heading="違っていたら、書いて伝えてください"
        value={draft}
        maxLength={GRILL_MESSAGE_MAX}
        disabled={thinking || searching}
        onChange={setDraft}
        onSend={() => answer()}
      />
    );
  } else if (chat.mode === "choice" && choices.length > 0) {
    panel = (
      <ChoiceReplies
        choices={choices}
        fromAi={chat.messages.length > 1}
        disabled={thinking}
        onChoose={(c) => answer(c)}
        onTypeInstead={() => setMode("free")}
        onChangeMode={() => setMode(null)}
      />
    );
  } else if (chat.mode === "choice" || chat.mode === "free") {
    // 選択肢がない質問では、選択肢で答えるモードでも入力欄を出す
    panel = (
      <FreeReply
        value={draft}
        maxLength={GRILL_MESSAGE_MAX}
        disabled={thinking}
        autoFocus
        onChange={setDraft}
        onSend={() => answer()}
        onChangeMode={() => setMode(null)}
      />
    );
  } else {
    panel = <ReplyModeButtons onSelect={setMode} />;
  }

  return (
    <Furi>
      <div className="flex min-h-0 flex-1 flex-col bg-paper font-sans text-ink">
        {/* 文字を大きくする設定では、ロゴの部分も会話と一緒にスクロールする(固定すると、会話と選択肢の
            ための場所がほとんど残らないため) */}
        {!largeText && <GrillMeHeader />}
  
        {/* 会話と下の操作エリアを1つのスクロールにまとめる。会話はロゴのすぐ下から始まり、
            操作エリア(選択肢・入力欄)は親指の届く画面の下に置く。会話が長くなったら、
            操作エリアは sticky で下に貼りついたまま、会話だけがスクロールする */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {largeText && <GrillMeHeader />}
          <div role="log" aria-live="polite" className="flex flex-col gap-4 px-7 pb-2 pt-7">
            <AiNameRow />
            {chat.messages.map((m, i) => (
              <ChatMessage key={i} role={m.role}>
                {/* こどもモードの読みは、最初の決まり文句だけに付ける(AI の返事・自分の入力には付けない) */}
                {i === 0 ? m.text : <NoFuri>{m.text}</NoFuri>}
              </ChatMessage>
            ))}
            {thinking && <ThinkingMessage />}
  
            {chat.conditions && (
              <ConditionsCard
                conditions={chat.conditions}
                searching={searching}
                onSwipe={() => startSwipe(chat.conditions!)}
                onRestart={restart}
              />
            )}
  
            {error && (
              <p role="alert" className="text-base font-bold text-danger">
                {error}
              </p>
            )}
          </div>
  
          {/* 返し方の欄は下に固定する。ただし文字を大きくする設定では、欄が高くなって会話を隠すので、
              固定せずに会話と一緒にスクロールする(globals.css の .grill-reply) */}
          <div className="grill-reply sticky bottom-0 mt-auto flex flex-col gap-2.5 bg-paper px-6 pb-4 pt-4">
            {panel}
            {started && !chat.conditions && !thinking && (
              <button
                type="button"
                onClick={restart}
                className="min-h-11 self-center px-2 text-base text-ink underline underline-offset-4"
              >
                最初からやり直す
              </button>
            )}
          </div>
          <div ref={bottomRef} />
        </div>
      </div>
    </Furi>
  );
}

/** AI が決めた条件のまとめと、「これでスワイプ」。 */
function ConditionsCard({
  conditions,
  searching,
  onSwipe,
  onRestart,
}: {
  conditions: GrillConditions;
  searching: boolean;
  onSwipe: () => void;
  onRestart: () => void;
}) {
  const w = useSeniorWords();
  return (
    <Furi>
      <section
        aria-label="AIが決めた条件"
        className="flex flex-col gap-3 rounded-[20px] border border-ink bg-white p-5"
      >
        <ReplyHeading>この条件で探します</ReplyHeading>
        <dl className="flex flex-col gap-2 text-base">
          <ConditionRow label="気分" value={conditions.moods.join("・") || "おまかせ"} />
          <ConditionRow
            label="お店の種類"
            value={conditions.types.map((t) => GRILL_PLACE_TYPES[t]).join(" / ")}
          />
          <ConditionRow label="検索語" value={conditions.keyword} />
          {conditions.mustHave && (
            <ConditionRow
              label="外せない条件"
              value={`${conditions.mustHave}（口コミで確かめます）`}
            />
          )}
          <ConditionRow
            label="予算"
            value={
              conditions.maxPriceTier === null
                ? "設定のまま"
                : priceLimitLabel(conditions.maxPriceTier)
            }
          />
        </dl>
        <button
          type="button"
          onClick={onSwipe}
          disabled={searching}
          className="mt-1 min-h-[3.25rem] rounded-full bg-ink text-base font-bold text-paper disabled:cursor-wait"
        >
          {searching ? "お店を探しています…" : w("これでスワイプ")}
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="min-h-11 self-center px-2 text-base text-ink underline underline-offset-4"
        >
          最初からやり直す
        </button>
      </section>
    </Furi>
  );
}

function ConditionRow({ label, value }: { label: string; value: string }) {
  return (
    <Furi>
      <div className="flex gap-3">
        <dt className="w-24 shrink-0 text-muted">{label}</dt>
        <dd className="min-w-0 flex-1 font-bold text-ink">{value}</dd>
      </div>
    </Furi>
  );
}
