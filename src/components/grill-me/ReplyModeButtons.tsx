import { ArrowLeftIcon, ChevronRightIcon, PenIcon, TapIcon } from "./icons";
import { Furi } from "@/components/Furi";
import { useLowVisionMode } from "@/hooks/useDisplayMode";

export type ReplyMode = "choice" | "free";

/**
 * 下の見出しの行。onChangeMode を渡すと、左に戻る矢印(「返し方を選んでください」へ戻る)を出す。
 * 矢印は見た目だけなので、読み上げ用に aria-label をつける。押せる範囲は 44px 四方。
 */
export function ReplyHeading({
  children,
  onChangeMode,
}: {
  children: React.ReactNode;
  onChangeMode?: () => void;
}) {
  const lowVision = useLowVisionMode();
  return (
    <Furi>
      <div className="flex min-h-11 items-center gap-1">
        {onChangeMode && (
          <button
            type="button"
            onClick={onChangeMode}
            aria-label="返し方を変える"
            title="返し方を変える"
            className={`-ml-3 flex h-11 shrink-0 items-center justify-center gap-0.5 rounded-full text-ink ${
              lowVision ? "pl-1.5 pr-3" : "w-11"
            }`}
          >
            <ArrowLeftIcon />
            {/* 見えにくい方モード: アイコンだけにせず文字を添える */}
            {lowVision && (
              <span aria-hidden className="text-sm font-bold">
                戻る
              </span>
            )}
          </button>
        )}
        <p className="text-base text-muted">{children}</p>
      </div>
    </Furi>
  );
}

/** 「選択肢で答える」「自分の言葉で答える」の2つのボタン(home)。 */
export function ReplyModeButtons({ onSelect }: { onSelect: (mode: ReplyMode) => void }) {
  return (
    <Furi>
      <>
        <ReplyHeading>返し方を選んでください</ReplyHeading>
        <button
          type="button"
          onClick={() => onSelect("choice")}
          className="flex min-h-[76px] items-center gap-2.5 rounded-2xl bg-ink px-4 py-3 text-left text-paper"
        >
          <TapIcon className="shrink-0" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-lg font-bold">選択肢で答える</span>
            <span className="text-base text-on-ink-note">
              ボタンを押すだけ。合うものがなければ自分で入力も
            </span>
          </span>
          <ChevronRightIcon className="shrink-0" />
        </button>
        <button
          type="button"
          onClick={() => onSelect("free")}
          className="flex min-h-[76px] items-center gap-2.5 rounded-2xl border border-ink bg-transparent px-4 py-3 text-left text-ink"
        >
          <PenIcon className="shrink-0" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-lg font-bold">自分の言葉で答える</span>
            <span className="text-base text-ink-note">思っていることをそのまま書いて伝える</span>
          </span>
          <ChevronRightIcon className="shrink-0" />
        </button>
      </>
    </Furi>
  );
}
