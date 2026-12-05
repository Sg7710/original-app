import { useSeniorMode } from "@/hooks/useDisplayMode";
import { seniorWords } from "@/lib/meshi/display";
import { Furi } from "@/components/Furi";

/**
 * Grill me の見出し: ロゴ「Grill me」と、説明のコピー。
 * ロゴの上には何も置かない(戻るボタン・アプリ名・横線なし)。
 */
export function GrillMeHeader() {
  const senior = useSeniorMode();
  return (
    <Furi>
      <header className="shrink-0 px-7 pb-2 pt-5">
        {senior ? (
          // シニアモード: 英語のロゴではなく、何をする画面かが分かる言葉にする
          <h1 className="text-3xl font-black text-ink">AIに相談</h1>
        ) : (
          <h1 className="flex items-baseline gap-2 font-display text-[76px] font-normal leading-[0.9]">
            <span className="tracking-[-0.03em] text-ink">Grill</span>
            <span className="italic text-terracotta">me</span>
          </h1>
        )}
        <p className="mt-4 text-base leading-[1.8] text-pretty text-ink-sub">
          {senior
            ? seniorWords("気分を話すだけで、AIがあなた専用のスワイプを作ります。")
            : "気分を話すだけで、AIがあなた専用のスワイプを作ります。"}
        </p>
      </header>
    </Furi>
  );
}
