import type { AiRankTagId } from "@/lib/meshi/quick-picks";
import type { RankTagConfig } from "@/lib/meshi/ai-rank";
import { DRINKING_TAG } from "./drinking";

/**
 * AI 判定ボタンのタグごとの設定(サーバー側だけで使う)。
 * 新しいタグは、設定ファイルを1つ作ってここに足し、@/lib/meshi/quick-picks にボタンを足す。
 */
export const RANK_TAGS: Record<AiRankTagId, RankTagConfig> = {
  drinking: DRINKING_TAG,
};
