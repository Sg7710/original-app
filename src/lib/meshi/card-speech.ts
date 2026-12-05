import { plainPrice, plainTravel } from "@/lib/meshi/display";

/**
 * スワイプのカードを、スマホの読み上げ機能(iPhone の VoiceOver・Android の TalkBack)で
 * 聞きやすく読ませるための文。カードの aria-label に使う。
 * 順番は「店名、ジャンル、距離、値段、営業の時刻、タグ、注意」。記号は言葉にする
 * (「徒歩約4分」→「歩いて約4分」、「¥¥」→「値段はふつう」)。絵文字は読ませない。
 *
 * アプリが自分で声を出すことはしない(Google Maps Platform 利用規約 3.2.3(a)(iv) で、
 * Google の情報を音声合成に使うことが禁止されているため)。読み上げは本人のスマホの機能に任せる。
 */
export function cardSpeech(card: {
  name: string;
  genre: string;
  /** 「徒歩約4分」など(分からないときは null) */
  travel: string | null;
  /** 距離の代わりに出す営業状況(「営業中」など。距離を出さないとき) */
  statusText?: string | null;
  price: string | null;
  /** 「まもなく開店 17:30」など */
  badge: string | null;
  /** 良い特徴のタグ(「こども向き」なども含む) */
  tags: string[];
  /** 注意タグ(「現金のみ」など) */
  caution: string | null;
}): string {
  const parts = [
    card.name,
    card.genre,
    card.travel && !card.travel.endsWith("—") ? plainTravel(card.travel) : (card.statusText ?? null),
    card.price ? plainPrice(card.price) : null,
    card.badge,
    card.tags.length > 0 ? `特徴、${card.tags.map(noEmoji).join("、")}` : null,
    card.caution ? `注意、${card.caution}` : null,
  ];
  return parts
    .map((p) => (p ? noEmoji(p) : ""))
    .filter((p) => p.length > 0)
    .join("。") + "。";
}

/** 絵文字を取り除く(読み上げで「子どもの顔」などと読まれないように) */
function noEmoji(text: string): string {
  return text.replace(/[\p{Extended_Pictographic}️‍]/gu, "").trim();
}
