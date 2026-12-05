import type { ReactNode } from "react";
import { Furi } from "@/components/Furi";

/** 会話の先頭に一度だけ出す、AI の名前の行。 */
export function AiNameRow() {
  return (
    <Furi>
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-terracotta font-display text-lg italic text-terracotta"
        >
          G
        </span>
        <p className="text-base">
          <span className="font-bold text-ink">Grill me AI</span>
          <span className="text-muted">がお聞きします</span>
        </p>
      </div>
    </Furi>
  );
}

/** 会話の1つの発言。AI は左に terracotta の吹き出し、自分は右に白い吹き出し。 */
export function ChatMessage({
  role,
  children,
}: {
  role: "user" | "assistant";
  children: ReactNode;
}) {
  if (role === "assistant") {
    return (
      <Furi>
        <p className="max-w-[88%] self-start whitespace-pre-wrap rounded-[4px_24px_24px_24px] bg-terracotta px-[22px] py-[18px] font-mincho text-[1.375rem] leading-[1.6] text-on-accent">
          <span className="sr-only">Grill me AI: </span>
          {children}
        </p>
      </Furi>
    );
  }
  return (
    <Furi>
      <p className="max-w-[80%] self-end whitespace-pre-wrap rounded-[24px_4px_24px_24px] border border-line bg-white px-5 py-3.5 text-base leading-[1.6] text-ink">
        <span className="sr-only">あなた: </span>
        {children}
      </p>
    </Furi>
  );
}

/** AI が返事を考えている間の表示。 */
export function ThinkingMessage() {
  return (
    <Furi>
      <p className="self-start rounded-[4px_24px_24px_24px] border border-terracotta px-[22px] py-3.5 text-base text-ink-sub">
        考えています…
      </p>
    </Furi>
  );
}
