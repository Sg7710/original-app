"use client";

import { useEffect } from "react";
import { useAccount } from "@/hooks/useAccount";
import { TEXT_SIZE_STORAGE_KEY } from "@/lib/meshi/display";
import { PhotoColorFilterDefs } from "@/components/PhotoColorFilter";

/**
 * 見やすさの設定(文字・ボタンの大きさ)を、アプリ全体に当てる。
 * <html data-text-size="large"> のように付けると、globals.css で基本の文字の大きさが変わり、
 * 文字の大きさに合わせて伸びる部分(rem で作った文字・ボタン・余白)がまとめて大きくなる。
 * 設定を読み終えるまでは何もしない(端末に覚えておいた大きさを、layout の最初のスクリプトが当てている)。
 * ログイン後の画面(スワイプ画面の MeshiApp・投票ページの PollPage)にだけ置く。アカウントの設定は
 * 1回の読み込みにつき1回だけ読むので、ログイン前の画面で読むと「ログインしていない」設定を覚えてしまうため。
 * 画面から離れるとき(ログアウトなど)は標準の大きさに戻す。
 */
export function DisplayPrefs() {
  const { loaded, settings } = useAccount();
  const textSize = settings.textSize;
  const displayMode = settings.displayMode;

  useEffect(() => {
    if (!loaded) return;
    const root = document.documentElement;
    if (textSize === "standard") delete root.dataset.textSize;
    else root.dataset.textSize = textSize;
    try {
      window.localStorage.setItem(TEXT_SIZE_STORAGE_KEY, textSize);
    } catch {
      // 覚えられなくても、次に開いたとき一瞬だけ標準の大きさになるだけ
    }
  }, [loaded, textSize]);

  // シニアモードでは薄い文字を濃くし、見えにくい方モードでははっきり表示にする
  // (globals.css の html[data-display-mode="senior"] / html[data-display-mode="lowVision"])
  useEffect(() => {
    if (!loaded) return;
    const root = document.documentElement;
    if (displayMode === "senior" || displayMode === "lowVision") root.dataset.displayMode = displayMode;
    else delete root.dataset.displayMode;
  }, [loaded, displayMode]);

  // 画面から離れたら(ログアウトしてログイン画面へ、など)標準に戻す
  useEffect(
    () => () => {
      delete document.documentElement.dataset.textSize;
      delete document.documentElement.dataset.displayMode;
    },
    [],
  );

  // 見えにくい方モードの写真の色補正のフィルター(オンのときだけ置く)
  return <PhotoColorFilterDefs />;
}
