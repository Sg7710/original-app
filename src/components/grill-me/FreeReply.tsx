import { useId } from "react";
import { ArrowUpIcon } from "./icons";
import { ReplyHeading } from "./ReplyModeButtons";
import { useLowVisionMode, useSeniorWords } from "@/hooks/useDisplayMode";
import { Furi } from "@/components/Furi";

/** 自分の言葉で答える(free): 入力欄と丸い送信ボタン。 */
export function FreeReply({
  heading = "思ったままでOKです",
  value,
  maxLength,
  disabled,
  autoFocus,
  onChange,
  onSend,
  onChangeMode,
}: {
  heading?: string;
  value: string;
  maxLength: number;
  /** AI が返事を考えている間は送れない */
  disabled: boolean;
  autoFocus?: boolean;
  onChange: (value: string) => void;
  onSend: () => void;
  /** 渡したときだけ「返し方を変える」を出す */
  onChangeMode?: () => void;
}) {
  const w = useSeniorWords();
  const lowVision = useLowVisionMode();
  const id = useId();
  const canSend = value.trim().length > 0 && !disabled;
  return (
    <Furi>
      <>
        <ReplyHeading onChangeMode={onChangeMode}>{heading}</ReplyHeading>
        <form
          className="flex items-end gap-2 rounded-[20px] border border-ink bg-white p-3 pl-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSend) onSend();
          }}
        >
          <label htmlFor={id} className="sr-only">
            {w("Grill me への返事")}
          </label>
          {/* 日本語入力の確定で送ってしまわないよう、Enter では送らない(送信ボタンで送る)。
              選んでいることを示す枠は、入力エリア全体(form)の外側に出す */}
          <textarea
            id={id}
            rows={3}
            autoFocus={autoFocus}
            value={value}
            maxLength={maxLength}
            onChange={(e) => onChange(e.target.value)}
            placeholder="例：疲れたから、静かな店でゆっくり温かいものが食べたい"
            className="min-w-0 flex-1 resize-none bg-transparent text-base leading-[1.6] text-ink placeholder:text-placeholder focus-ring-outside"
          />
          <button
            type="submit"
            aria-label="送信"
            disabled={!canSend}
            className={`flex h-12 shrink-0 items-center justify-center gap-1 rounded-full bg-ink text-paper disabled:opacity-40 ${
              lowVision ? "px-4" : "w-12"
            }`}
          >
            <ArrowUpIcon />
            {/* 見えにくい方モード: アイコンだけにせず文字を添える */}
            {lowVision && (
              <span aria-hidden className="text-sm font-bold">
                送る
              </span>
            )}
          </button>
        </form>
      </>
    </Furi>
  );
}
