"use client";

import { useEffect, useState } from "react";
import { useSeniorMode } from "@/hooks/useDisplayMode";
import {
  isQuickPickUsable,
  QUICK_PICKS,
  usableLabel,
  type QuickPickId,
} from "@/lib/meshi/quick-picks";
import { Furi } from "@/components/Furi";

interface QuickPickBarProps {
  /** 設定でオンにしたボタン(この順に並べる。モーニング・ランチは時間内なら左端、時間外なら右端) */
  ids: QuickPickId[];
  /** 今このボタンの条件でスワイプしている */
  activeId: QuickPickId | null;
  /** このボタンの条件で探している途中 */
  loadingId: QuickPickId | null;
  onPick: (id: QuickPickId) => void;
  /** 押してあるボタンをもう一度押した: いつものスワイプに戻る */
  onClear: () => void;
  /** 探せなかったときの一言 */
  error?: string | null;
}

/** 押せる時間が変わるので、この間隔で表示を見直す。 */
const CLOCK_REFRESH_MS = 30_000;

/**
 * スワイプ画面の上に並ぶ「あるある」ボタン(☕ モーニング・🍱 ランチなど)。横にスクロールできる。
 * 時間外のボタンは薄く出し、押すと使える時間を伝える。
 */
export function QuickPickBar({
  ids,
  activeId,
  loadingId,
  onPick,
  onClear,
  error,
}: QuickPickBarProps) {
  const [now, setNow] = useState(() => Date.now());
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CLOCK_REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  // お知らせ(「ランチは 10:30〜14:00 に使えます」)は3秒で消す。シニアモードは読む前に消えないように
  // 消さない(ほかのボタンを押すと消える)
  const senior = useSeniorMode();
  useEffect(() => {
    if (!notice || senior) return;
    const timer = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [notice, senior]);

  if (ids.length === 0) return null;

  // 時間で使えるかが変わるボタン(モーニング・ランチ)は、使える時間なら左端、時間外なら右端に並べる。
  // ほかのボタンは設定の順のまま、そのあいだに並べる
  const isTimed = (id: QuickPickId) => QUICK_PICKS[id].kind === "meal";
  const usableNow = (id: QuickPickId) => isQuickPickUsable(QUICK_PICKS[id], now);
  const ordered = [
    ...ids.filter((id) => isTimed(id) && usableNow(id)),
    ...ids.filter((id) => !isTimed(id)),
    ...ids.filter((id) => isTimed(id) && !usableNow(id)),
  ];

  return (
    <Furi>
      <div className="shrink-0">
        <div
          className="flex gap-2 overflow-x-auto px-5 pb-[4px] pt-[8px] [scrollbar-width:none]"
          role="group"
          aria-label="条件のボタン"
        >
          {ordered.map((id) => {
            const pick = QUICK_PICKS[id];
            const active = activeId === id;
            const loading = loadingId === id;
            const usable = isQuickPickUsable(pick, now);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                disabled={loadingId !== null}
                onClick={() => {
                  if (active) return onClear();
                  if (!usable) {
                    setNotice(`${pick.label}は ${usableLabel(pick)} に使えます`);
                    return;
                  }
                  setNotice(null);
                  onPick(id);
                }}
                className={`flex h-[min(2.25rem,40px)] shrink-0 items-center gap-1 rounded-full px-3.5 text-xs font-bold ${
                  active
                    ? "bg-text-primary text-white"
                    : usable
                      ? "border border-card-border bg-white text-text-primary"
                      : // 時間外: うすくする(文字が読みにくくなる)のではなく、点線の枠と「時間外」の文字で見分ける
                        "border border-dashed border-[#8f8878] bg-white text-text-secondary"
                } disabled:cursor-wait`}
              >
                <span aria-hidden>{pick.emoji}</span>
                {loading ? "探しています…" : pick.label}
                {!usable && !active && <span className="font-normal">（時間外）</span>}
                {active && (
                  <span aria-label="やめる" className="ml-0.5">
                    ✕
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {(notice || error) && (
          <p
            role={error && !notice ? "alert" : "status"}
            className={`px-5 pt-1 text-xs font-bold ${notice ? "text-text-secondary" : "text-[#BF3A25]"}`}
          >
            {notice ?? error}
          </p>
        )}
      </div>
    </Furi>
  );
}
