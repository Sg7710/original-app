"use client";

import { saveQuickPicks, useAccount } from "@/hooks/useAccount";
import { QUICK_PICK_IDS, QUICK_PICKS, usableLabel } from "@/lib/meshi/quick-picks";
import { quickPicksForMode } from "@/lib/meshi/display";
import { useSeniorWords } from "@/hooks/useDisplayMode";
import { Furi } from "@/components/Furi";

/**
 * スワイプ画面の上の「あるある」ボタン(モーニング・ランチ・デート・飲み・カフェなど)のオン／オフ。
 * プロフィール画面と、スワイプ画面の左上から開く「探す条件」の両方で使う。押したらすぐ保存する。
 * シニアモード・こどもモードでは、スワイプ画面に出さないボタン(シニアはデート・飲み・チェーン店・家族、
 * こどもはデート・飲み)は一覧にも出さない(オン・オフの状態はそのまま覚えておき、モードを
 * やめたら元どおりに出る)。
 */
export function QuickPickToggles() {
  const w = useSeniorWords();
  const account = useAccount();
  const ids = quickPicksForMode(account.settings.displayMode, QUICK_PICK_IDS);
  return (
    <Furi>
      <>
        <p className="text-xs text-text-tertiary">
          {w("オンにしたボタンがスワイプ画面の上に出ます。押すと、その条件のお店だけを探します。")}
        </p>
        <ul className="flex flex-col gap-2">
          {ids.map((id) => {
            const pick = QUICK_PICKS[id];
            const on = account.settings.quickPicks.includes(id);
            return (
              <li key={id}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  onClick={() => {
                    const next = on
                      ? account.settings.quickPicks.filter((p) => p !== id)
                      : QUICK_PICK_IDS.filter(
                          (p) => p === id || account.settings.quickPicks.includes(p),
                        );
                    void saveQuickPicks(next);
                  }}
                  className="flex w-full items-center gap-3 rounded-[14px] border border-card-border px-3 py-2.5 text-left"
                >
                  <span className="text-xl" aria-hidden>
                    {pick.emoji}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm font-bold text-text-primary">{pick.label}</span>
                    <span className="text-xs text-text-tertiary">
                      {pick.kind === "meal" ? `${usableLabel(pick)} に使えます` : pick.description}
                    </span>
                  </span>
                  {/* 色とつまみの位置だけでなく、文字でもオン/オフが分かるようにする */}
                  <span
                    aria-hidden
                    className={`w-6 shrink-0 text-right text-xs font-bold ${on ? "text-text-primary" : "text-text-secondary"}`}
                  >
                    {on ? "オン" : "オフ"}
                  </span>
                  {/* オン = 黒地に白い丸、オフ = 白地に灰色の縁と灰色の丸。
                    灰色(#8f8878)は白とのコントラスト比 3.5:1(WCAG 2.2 AA の文字以外の基準 3:1 以上) */}
                  <span
                    aria-hidden
                    className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                      on
                        ? "justify-end bg-text-primary"
                        : "justify-start bg-white ring-2 ring-inset ring-[#8f8878]"
                    }`}
                  >
                    <span
                      className={`rounded-full ${
                        on ? "h-5 w-5 bg-white shadow" : "ml-0.5 h-4 w-4 bg-[#8f8878]"
                      }`}
                    />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </>
    </Furi>
  );
}
