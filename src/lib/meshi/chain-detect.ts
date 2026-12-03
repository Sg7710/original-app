import { findChain, normalizeStoreName } from "@/lib/data/chain-stores";
import type { Store } from "@/types/store";

/**
 * チェーン店かどうかを決める(チェーン店ボタン・デートなどで共通で使う)。
 * 1. リスト(@/lib/data/chain-stores の findChain)に当てはまる店
 * 2. 自動判定(リストにない店): 一緒に取れた店の中で
 *    - 支店名(「福井店」など)を取ると、同じ名前の店が2軒以上ある
 *    - 公式サイトとして同じドメインのトップページを登録している店が2軒以上ある
 *      (Instagram・食べログ・ショッピングモールなど、いろいろな店が使う共通のサイトは除く。
 *      商業施設の中の店は「minie-fukui.com/shop/pid3251/」のように施設のサイトの店ごとのページを
 *      登録しているので、トップページどうしのときだけ比べる。店ごとのページを登録しているチェーン店は、
 *      たいてい店名も同じなので「同じ名前」で拾える)
 * 自動判定は「一緒に取れた店の中」で比べるので、近くに1軒しかないチェーン店はリストにないと拾えない。
 */

export interface ChainCandidate {
  placeId: string;
  name: string;
  websiteUri?: string | null;
}

export interface ChainMatch {
  /** カードに出すチェーン名(リストならリストの名前、自動判定なら支店名を取った店名) */
  chainName: string;
  /** カードに出すジャンル(リストならリストのカテゴリ、自動判定なら「チェーン店」) */
  category: string;
  source: "list" | "auto";
}

/** 自動判定でつけるジャンル。 */
export const AUTO_CHAIN_CATEGORY = "チェーン店";

/** 支店を表す言葉で終わる部分(「福井駅前店」「2号店」「丸岡分店」「総本店」など)。 */
const BRANCH_SUFFIX = /(店|号店|分店|本店|支店)$/;
/** かっこ書き(「(福井店)」など)。 */
const BRACKETS = /[(（[［【「][^)）\]］】」]*[)）\]］】」]/g;

/**
 * 同じ名前とみなすには短すぎる・ありふれた店名(「カフェ」「居酒屋」だけの店などを、
 * 別々のお店なのにチェーン店とみなさないように)。normalizeStoreName() 済みで比べる。
 */
const GENERIC_NAMES = new Set(
  [
    "カフェ",
    "cafe",
    "coffee",
    "喫茶",
    "喫茶店",
    "珈琲",
    "コーヒー",
    "バー",
    "bar",
    "居酒屋",
    "酒場",
    "食堂",
    "レストラン",
    "restaurant",
    "ラーメン",
    "らーめん",
    "中華そば",
    "寿司",
    "すし",
    "鮨",
    "焼肉",
    "焼鳥",
    "やきとり",
    "そば",
    "うどん",
    "とんかつ",
    "定食",
    "弁当",
    "お弁当",
    "パン",
    "ベーカリー",
  ].map(normalizeStoreName),
);

/**
 * いろいろな店が公式サイトとして登録する共通のサイト(SNS・グルメサイト・予約サイト・
 * ホームページ作成サービス・ショッピングモールなど)。同じでもチェーン店とはみなさない。
 * 「xxx.wixsite.com」のような下の階層も含む。
 */
const SHARED_DOMAINS = [
  // SNS・リンク集
  "instagram.com",
  "facebook.com",
  "twitter.com",
  "x.com",
  "tiktok.com",
  "youtube.com",
  "line.me",
  "lin.ee",
  "linktr.ee",
  "lit.link",
  "note.com",
  "ameblo.jp",
  // グルメサイト・予約
  "tabelog.com",
  "hotpepper.jp",
  "gnavi.co.jp",
  "retty.me",
  "hitosara.com",
  "ikyu.com",
  "ozmall.co.jp",
  "owst.jp",
  "toreta.in",
  "tablecheck.com",
  "ebica.jp",
  "yoyaku.toreta.in",
  "food-pass.jp",
  // ホームページ作成サービス・地図
  "google.com",
  "goo.gl",
  "g.page",
  "business.site",
  "wixsite.com",
  "jimdofree.com",
  "jimdo.com",
  "jimdosite.com",
  "studio.site",
  "peraichi.com",
  "crayonsite.net",
  "base.shop",
  "thebase.in",
  "square.site",
  "shopinfo.jp",
  "storeinfo.jp",
  "weebly.com",
  "wordpress.com",
  "blogspot.com",
  "fc2.com",
  "goope.jp",
  // ショッピングモール・駅ビル・百貨店(中の店がモールのページを登録していることがある)
  "aeon.jp",
  "aeonmall.com",
  "lumine.ne.jp",
  "parco.jp",
  "0101.co.jp",
  "atre.co.jp",
  "ecute.jp",
  "sogo-seibu.jp",
  "takashimaya.co.jp",
  "daimaru.co.jp",
  "mitsukoshi.mistore.jp",
  "isetan.mistore.jp",
  "hankyu-dept.co.jp",
  "tokyu-dept.co.jp",
  "mitsui-shopping-park.com",
  "opa-club.com",
  "apita.co.jp",
  "lalaport.jp",
];

/** 店名から支店名・かっこ書きを取った部分(カード用。空白はそのまま)。 */
export function chainBaseName(name: string): string {
  const parts = name
    .normalize("NFKC")
    .replace(BRACKETS, " ")
    .split(/\s+/)
    .filter((p) => p.length > 0);
  // 2つ以上に分かれていて、最後が「◯◯店」なら支店名とみなして取る
  while (parts.length > 1 && BRANCH_SUFFIX.test(parts[parts.length - 1])) parts.pop();
  return parts.join(" ");
}

/** 同じ名前か比べるための鍵(短すぎる・ありふれた名前なら null)。 */
function nameKey(name: string): string | null {
  const key = normalizeStoreName(chainBaseName(name));
  if (key.length < 3 || GENERIC_NAMES.has(key)) return null;
  return key;
}

/** 公式サイトのドメイン(共通のサイト・トップページ以外のページなら null)。 */
export function siteDomain(websiteUri: string | null | undefined): string | null {
  if (!websiteUri) return null;
  let host: string;
  let path: string;
  try {
    const url = new URL(websiteUri);
    host = url.hostname.toLowerCase();
    path = url.pathname;
  } catch {
    return null;
  }
  // トップページ(「/」「/index.html」など)以外は比べない
  if (!/^\/(index\.(html?|php))?$/i.test(path)) return null;
  host = host.replace(/^www\./, "");
  if (SHARED_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`))) return null;
  return host;
}

/** 店ごとにチェーン店かどうかを判定する。チェーン店だけが入った Map(placeId → 判定)を返す。 */
export function detectChains(candidates: ChainCandidate[]): Map<string, ChainMatch> {
  const result = new Map<string, ChainMatch>();

  // 同じ名前・同じドメインの店を数える(同じ店が2回入っていても1軒と数える)
  const byName = new Map<string, Set<string>>();
  const byDomain = new Map<string, Set<string>>();
  const count = (map: Map<string, Set<string>>, key: string | null, id: string) => {
    if (!key) return;
    const ids = map.get(key) ?? new Set<string>();
    ids.add(id);
    map.set(key, ids);
  };
  for (const c of candidates) {
    count(byName, nameKey(c.name), c.placeId);
    count(byDomain, siteDomain(c.websiteUri), c.placeId);
  }

  for (const c of candidates) {
    if (result.has(c.placeId)) continue;
    const listed = findChain(c.name);
    if (listed) {
      result.set(c.placeId, { chainName: listed.name, category: listed.category, source: "list" });
      continue;
    }
    const key = nameKey(c.name);
    const domain = siteDomain(c.websiteUri);
    const sameName = key ? (byName.get(key)?.size ?? 0) >= 2 : false;
    const sameSite = domain ? (byDomain.get(domain)?.size ?? 0) >= 2 : false;
    if (sameName || sameSite) {
      result.set(c.placeId, {
        chainName: chainBaseName(c.name),
        category: AUTO_CHAIN_CATEGORY,
        source: "auto",
      });
    }
  }
  return result;
}

/** カードのタグに出す一言(例: 「スシロー／回転寿司」「〇〇／チェーン店」)。 */
export function chainTag(match: ChainMatch): string {
  return `${match.chainName}／${match.category}`;
}

/** チェーン店ボタンのカード上部の帯。 */
export const CHAIN_HIGHLIGHT = "🏪 チェーン店";

/** 移動時間(分)。分からない店は最後に並べる。 */
const minutesOf = (s: Store) => s.travelMinutes ?? s.walkMinutes ?? Number.POSITIVE_INFINITY;

/** 近い順(移動時間の短い順)に並べる。 */
export function sortByNearest(stores: Store[]): Store[] {
  return [...stores].sort((a, b) => minutesOf(a) - minutesOf(b));
}

/**
 * チェーン店ボタンの絞り込み: チェーン店だけを残し、カードのタグ(「スシロー／回転寿司」)と帯をつけて、
 * 近い順(移動時間の短い順)に並べる。同じ店(placeId)は1件にまとめる。
 * 判定は渡した店全部の中で比べる(自動判定の「同じ名前が2軒以上」などのため)。
 */
export function keepChainStores(stores: Store[]): Store[] {
  const unique = [...new Map(stores.map((s) => [s.placeId, s])).values()];
  const matches = detectChains(
    unique.map((s) => ({ placeId: s.placeId, name: s.name, websiteUri: s.websiteUrl })),
  );
  return sortByNearest(
    unique
      .filter((s) => matches.has(s.placeId))
      .map((s) => ({
        ...s,
        highlight: CHAIN_HIGHLIGHT,
        tags: [chainTag(matches.get(s.placeId)!)],
      })),
  );
}
