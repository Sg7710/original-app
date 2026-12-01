"use client";

import { useEffect, useRef, useState } from "react";
import type { Coords } from "@/hooks/useLocation";
import type { Reach } from "@/lib/meshi/reach";
import type { Store } from "@/types/store";
import {
  GRILL_MESSAGE_MAX,
  GRILL_PLACE_TYPES,
  type GrillConditions,
  type GrillMessage,
  type GrillReply,
} from "@/lib/meshi/grill";
import { fetchGrillStores } from "@/lib/meshi/deck-fetch";
import { priceLimitLabel } from "./SearchConditions";

/** 最初の気分の質問で出す候補。 */
const OPENING_CHOICES = [
  "さっぱり",
  "がっつり",
  "甘いもの",
  "お酒も飲みたい",
  "おしゃれなところ",
  "安く早く",
  "おまかせ",
];

/** 答え方。choices = 候補ボタンから選ぶ(合わなければ自分で入力)、free = 自由に入力。 */
export type GrillMode = "choices" | "free";

/** 会話の最初の決まり文句(AI には送らない)。 */
function openingMessage(mode: GrillMode): GrillMessage {
  return mode === "choices"
    ? {
        role: "assistant",
        text: "今どんな気分？　近いものを選んでください。",
        choices: OPENING_CHOICES,
      }
    : {
        role: "assistant",
        text: "今どんな気分？　自由に教えてください。\n（例：さっぱりしたい、食べ放題、お酒も飲みたい）",
      };
}

export interface GrillChat {
  /** まだ答え方を選んでいなければ null */
  mode: GrillMode | null;
  messages: GrillMessage[];
  /** AI が決めた条件(まだなら null) */
  conditions: GrillConditions | null;
}

export const EMPTY_GRILL_CHAT: GrillChat = {
  mode: null,
  messages: [],
  conditions: null,
};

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
 */
export function GrillTab({ chat, onChatChange, coords, reach, onDeck }: GrillTabProps) {
  const [draft, setDraft] = useState("");
  // 候補ボタンのモードで「その他（自分で入力）」を押したら入力欄を出す
  const [typing, setTyping] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [chat.messages.length, chat.conditions, thinking]);

  /** 入力欄の文字か、押した候補(choice)を返事として送る。 */
  async function send(choice?: string) {
    const text = (choice ?? draft).trim();
    if (!text || thinking || searching) return;
    const messages: GrillMessage[] = [...chat.messages, { role: "user", text }];
    onChatChange({ ...chat, messages, conditions: null });
    setDraft("");
    setTyping(false);
    setError(null);
    setThinking(true);
    try {
      const res = await fetch("/api/grill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages }),
      });
      if (res.status === 503) {
        onChatChange(chat);
        if (!choice) setDraft(text);
        setError("AI の準備がまだできていません（AI の鍵が設定されていません）。");
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const reply = (await res.json()) as GrillReply;
      onChatChange({
        ...chat,
        messages: [
          ...messages,
          { role: "assistant", text: reply.text, choices: reply.choices ?? [] },
        ],
        conditions: reply.done ? reply.conditions : null,
      });
    } catch {
      // 送れなかった発言は入力欄に戻す(会話は送る前の状態に戻す)
      onChatChange(chat);
      if (!choice) setDraft(text);
      setError("AI とうまくつながりませんでした。もう一度送ってください。");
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

  const asking = !chat.conditions;
  // 候補ボタンは、候補から選ぶモードで、最後の発言が AI の質問で、返事を待っていないときだけ出す
  const last = chat.messages[chat.messages.length - 1];
  const choices =
    chat.mode === "choices" && asking && !thinking && last?.role === "assistant"
      ? (last.choices ?? [])
      : [];
  // 入力欄: 自由入力モード、条件が出たあと(直すため)、「その他」を押したとき、候補がないとき
  const showInput =
    chat.mode === "free" || !asking || typing || (!thinking && choices.length === 0);

  if (chat.mode === null) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <h2 className="shrink-0 px-5 pb-2 pt-4 text-2xl font-black text-text-primary">Grill me</h2>
        <div className="flex flex-1 flex-col justify-center gap-3 px-8 pb-10">
          <p className="mb-2 text-center text-base font-bold text-text-primary">
            今の気分、どう伝える？
          </p>
          {(
            [
              ["choices", "👆 選択肢から選ぶ", "ボタンを押すだけ。合うものがなければ自分で入力も"],
              ["free", "✏️ 自由に入力する", "思っていることをそのまま書いて伝える"],
            ] as const
          ).map(([mode, label, note]) => (
            <button
              key={mode}
              type="button"
              onClick={() => {
                onChatChange({
                  mode,
                  messages: [openingMessage(mode)],
                  conditions: null,
                });
                setError(null);
              }}
              className="flex flex-col items-start gap-1 rounded-[20px] border border-card-border bg-white px-5 py-4 text-left active:bg-accent"
            >
              <span className="text-base font-black text-text-primary">{label}</span>
              <span className="text-xs text-text-secondary">{note}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center justify-between px-5 pb-2 pt-4">
        <h2 className="text-2xl font-black text-text-primary">Grill me</h2>
        {
          <button
            type="button"
            onClick={() => {
              onChatChange(EMPTY_GRILL_CHAT);
              setDraft("");
              setTyping(false);
              setError(null);
            }}
            className="h-9 rounded-full px-3 text-xs font-bold text-text-secondary"
          >
            最初からやり直す
          </button>
        }
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-3" aria-live="polite">
        <div className="flex flex-col gap-2.5">
          {chat.messages.map((m, i) => (
            <p
              key={i}
              className={`max-w-[85%] whitespace-pre-wrap rounded-[18px] px-4 py-2.5 text-sm leading-relaxed ${
                m.role === "user"
                  ? "self-end bg-accent font-bold text-text-primary"
                  : "self-start bg-white text-text-primary shadow-[0_2px_8px_rgba(26,24,19,0.06)]"
              }`}
            >
              {m.text}
            </p>
          ))}
          {choices.length > 0 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="答えの候補">
              {choices.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => send(c)}
                  className="h-10 rounded-full border border-card-border bg-white px-4 text-sm font-bold text-text-primary active:bg-accent"
                >
                  {c}
                </button>
              ))}
              {!typing && (
                <button
                  type="button"
                  onClick={() => setTyping(true)}
                  className="h-10 rounded-full border border-dashed border-card-border bg-white px-4 text-sm font-bold text-text-secondary"
                >
                  ✏️ その他（自分で入力）
                </button>
              )}
            </div>
          )}
          {thinking && (
            <p className="self-start rounded-[18px] bg-white px-4 py-2.5 text-sm text-text-tertiary">
              考えています…
            </p>
          )}

          {chat.conditions && (
            <div className="mt-1 flex flex-col gap-2 rounded-[20px] border border-card-border bg-white p-4">
              <ConditionRow label="気分" value={chat.conditions.moods.join("・") || "おまかせ"} />
              <ConditionRow
                label="お店の種類"
                value={chat.conditions.types.map((t) => GRILL_PLACE_TYPES[t]).join(" / ")}
              />
              <ConditionRow label="検索語" value={chat.conditions.keyword} />
              {chat.conditions.mustHave && (
                <ConditionRow
                  label="外せない条件"
                  value={`${chat.conditions.mustHave}（口コミで確かめます）`}
                />
              )}
              <ConditionRow
                label="予算"
                value={
                  chat.conditions.maxPriceTier === null
                    ? "設定のまま"
                    : priceLimitLabel(chat.conditions.maxPriceTier)
                }
              />
              <button
                type="button"
                onClick={() => startSwipe(chat.conditions!)}
                disabled={searching}
                className="mt-2 h-12 rounded-full bg-accent text-sm font-black text-text-primary disabled:opacity-60"
              >
                {searching ? "お店を探しています…" : "これでスワイプ"}
              </button>
              <p className="text-center text-[11px] text-text-tertiary">
                違っていたら、下に入力して伝えてください
              </p>
            </div>
          )}

          {error && (
            <p role="alert" className="text-center text-xs font-bold text-[#D8452F]">
              {error}
            </p>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {showInput && (
        <form
          className="flex shrink-0 gap-2 border-t border-card-border bg-app px-5 py-3"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <input
            autoFocus={typing}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={GRILL_MESSAGE_MAX}
            placeholder={asking ? "気分を入力" : "条件を直すなら入力"}
            aria-label="Grill me への返事"
            className="h-12 min-w-0 flex-1 rounded-full border border-card-border bg-white px-4 text-base text-text-primary"
          />
          <button
            type="submit"
            disabled={!draft.trim() || thinking}
            className="h-12 shrink-0 rounded-full bg-text-primary px-5 text-sm font-bold text-white disabled:opacity-40"
          >
            送信
          </button>
        </form>
      )}
    </div>
  );
}

function ConditionRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3 text-sm">
      <span className="w-20 shrink-0 text-xs font-bold text-text-tertiary">{label}</span>
      <span className="min-w-0 flex-1 font-bold text-text-primary">{value}</span>
    </div>
  );
}
