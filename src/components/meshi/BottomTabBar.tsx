"use client";

import { Fragment } from "react";
import { useSeniorMode } from "@/hooks/useDisplayMode";

import { Furi } from "@/components/Furi";
export type Tab = "swipe" | "fav" | "grill" | "profile";

interface BottomTabBarProps {
  tab: Tab;
  favCount: number;
  onChange: (tab: Tab) => void;
}

/**
 * タブのアイコン(線幅 1.6 のインライン SVG。色は文字色に合わせる)。
 * 選ばれていないタブの色(text-tertiary)も白とのコントラスト比 3:1 以上(WCAG 2.2 AA の文字以外の基準)。
 */
function TabIcon({ tab }: { tab: Tab }) {
  return (
    <Furi>
      <svg
        aria-hidden
        // 文字・ボタンの大きさの設定に合わせて伸びる(1.5rem = 標準で24px)
        className="size-6"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {tab === "swipe" && (
          // 重なったカード(1枚ずつめくる)
          <>
            <rect x="7" y="3.5" width="11" height="15" rx="2.2" />
            <path d="M5 7.2v11.3a2 2 0 0 0 2 2h8.5" />
          </>
        )}
        {tab === "fav" && (
          // 食べたいリスト(チェックのついた一覧)
          <>
            <path d="M10 6.5h10M10 12h10M10 17.5h10" />
            <path d="m3.5 6.5 1.3 1.3L7 5.5M3.5 12l1.3 1.3L7 11M3.5 17.5l1.3 1.3L7 16.5" />
          </>
        )}
        {tab === "grill" && (
          // 会話中(重なった2つの吹き出しと、話している途中の点)
          <>
            <path d="M14.5 4.5h-9A2.5 2.5 0 0 0 3 7v5.5A2.5 2.5 0 0 0 5.5 15H6v3l3.5-3h5a2.5 2.5 0 0 0 2.5-2.5V7a2.5 2.5 0 0 0-2.5-2.5Z" />
            <path d="M17 9h1.5A2.5 2.5 0 0 1 21 11.5V16a2.5 2.5 0 0 1-2.5 2.5H18v2.5l-3-2.5h-3.5a2.5 2.5 0 0 1-2.3-1.5" />
            <path d="M7.5 9.8h.01M10 9.8h.01M12.5 9.8h.01" strokeWidth={2.2} />
          </>
        )}
        {tab === "profile" && (
          // 人
          <>
            <circle cx="12" cy="8" r="3.8" />
            <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
          </>
        )}
      </svg>
    </Furi>
  );
}

/** 「|」のところでだけ折り返してよい(狭い画面・大きい文字で「食べたい／リスト」の2行にする) */
const TABS: { key: Tab; label: string }[] = [
  { key: "swipe", label: "スワイプ" },
  { key: "fav", label: "食べたい|リスト" },
  { key: "grill", label: "Grill me" },
  { key: "profile", label: "プロフィール" },
];

/** シニアモードでの呼び方(英語・カタカナを減らす) */
const SENIOR_LABELS: Partial<Record<Tab, string>> = { swipe: "さがす", grill: "AIに相談" };

export function BottomTabBar({ tab, favCount, onChange }: BottomTabBarProps) {
  const senior = useSeniorMode();
  return (
    <Furi>
      <div className="flex shrink-0 gap-1.5 border-t border-card-border bg-white px-3 pb-3 pt-2.5 sm:pb-[30px]">
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => onChange(t.key)}
              className={`relative flex min-h-[3.25rem] flex-1 flex-col items-center justify-center gap-0.5 rounded-[18px] text-xs font-bold ${
                active ? "bg-tab-active text-text-primary" : "text-text-tertiary"
              }`}
            >
              <TabIcon tab={t.key} />
              {/* 言葉の途中では折り返さない(「プロフィ／ール」にしない)。文字を大きくする設定でも、
                  4つ並べて入るように13pxまで(アイコンとボタンは大きくなる) */}
              <span className="text-[min(0.75rem,13px)] leading-tight [word-break:keep-all]">
                {((senior && SENIOR_LABELS[t.key]) || t.label).split("|").map((part, i) => (
                  <Fragment key={part}>
                    {i > 0 && <wbr />}
                    {part}
                  </Fragment>
                ))}
              </span>
              {t.key === "fav" && favCount > 0 && (
                <span className="absolute right-2 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 font-mono text-xs font-bold text-text-primary">
                  {favCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </Furi>
  );
}
