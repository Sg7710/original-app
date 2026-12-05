import { findChain } from "./chain-stores";

/**
 * 家族・こどもの判定で使う、チェーン店の印(AI に「家族連れ・子どもに実際に選ばれている店」として渡す)。
 * 名前は @/lib/data/chain-stores の name と同じ書き方にする(findChain で当てた店の name で比べる)。
 * 店を増やす・減らすときは、ここのリストを直す。
 */

/** このカテゴリのチェーン店は isFamilyChain(家族連れの定番) */
export const FAMILY_CHAIN_CATEGORIES = [
  "ファミレス",
  "回転寿司",
  "ファストフード",
  "うどん・そば",
  "焼肉・鍋",
];

/** 子ども料金が無料・割安な食べ放題のチェーン(hasKidsDeal) */
export const KIDS_DEAL_CHAINS = [
  "牛角",
  "焼肉きんぐ",
  "しゃぶ葉",
  "ゆず庵",
  "しゃぶしゃぶ温野菜",
  "道とん堀",
  "串家物語",
  "シェーキーズ",
  "すたみな太郎",
  "鎌倉パスタ",
  "グラッチェガーデンズ",
];

/** 子どもに人気のチェーン(isKidsPopularChain) */
export const KIDS_POPULAR_CHAINS = [
  "サイゼリヤ",
  "くら寿司",
  "はま寿司",
  "ガスト",
  "スシロー",
  "マクドナルド",
  "焼肉きんぐ",
  "しゃぶ葉",
  "丸亀製麺",
  "ココス",
  "ハンバーグレストラン びっくりドンキー",
  "ビッグボーイ",
  "ジョナサン",
  "デニーズ",
];

/** 「居酒屋」カテゴリでも、家族向けなので外さないチェーン */
export const FAMILY_FRIENDLY_IZAKAYA_CHAINS = ["串カツ田中", "串家物語"];

/** 名前で外すチェーン(居酒屋カテゴリ以外) */
export const FAMILY_EXCLUDED_CHAINS = ["快活CLUB"];

export interface FamilyChainMarks {
  isFamilyChain: boolean;
  hasKidsDeal: boolean;
  isKidsPopularChain: boolean;
}

/** 店名から、AI に渡すチェーン店の印をつける。チェーン店リストにない店は全部 false。 */
export function familyChainMarks(storeName: string): FamilyChainMarks {
  const chain = findChain(storeName);
  if (!chain) return { isFamilyChain: false, hasKidsDeal: false, isKidsPopularChain: false };
  return {
    isFamilyChain: FAMILY_CHAIN_CATEGORIES.includes(chain.category),
    hasKidsDeal: KIDS_DEAL_CHAINS.includes(chain.name),
    isKidsPopularChain: KIDS_POPULAR_CHAINS.includes(chain.name),
  };
}

/**
 * AI に渡す前に、店名で外すチェーン店か。
 * 居酒屋カテゴリ(串カツ田中・串家物語は除く)と、快活CLUB。
 */
export function isFamilyExcludedChain(storeName: string): boolean {
  const chain = findChain(storeName);
  if (!chain) return false;
  if (FAMILY_EXCLUDED_CHAINS.includes(chain.name)) return true;
  return chain.category === "居酒屋" && !FAMILY_FRIENDLY_IZAKAYA_CHAINS.includes(chain.name);
}
