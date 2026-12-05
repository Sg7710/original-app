"use client";

import {
  cloneElement,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { useKidsMode } from "@/hooks/useDisplayMode";
import { furiParts } from "@/lib/meshi/furigana";
import { kidsWords } from "@/lib/meshi/kids-words";

/**
 * こどもモードのときだけ、中に書いた文字を、やさしい言葉に置きかえて(@/lib/meshi/kids-words)、
 * 漢字に小さく読みを付ける(<ruby>)。
 * 各画面の部品の return を <Furi> で囲む。囲んだ中の要素の文字を順にたどって付けるが、
 * 別の部品(<StoreCard /> など)の中まではたどらないので、その部品の中でも <Furi> で囲む。
 * 店名・住所・口コミなど、Google から来る文字は <NoFuri> で囲んで、置きかえも読みもしない。
 * ほかのモードでは何もしない。読みの一覧は @/lib/meshi/furigana。
 */
export function Furi({ children }: { children: ReactNode }) {
  const kids = useKidsMode();
  return <>{kids ? walk(children) : children}</>;
}

/** 中の文字に読みを付けない(店名など、Google から来る文字) */
export function NoFuri({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

/**
 * NoFuri の目印。開発中の自動の読み込み直し(ホットリロード)で NoFuri の関数が作り直されると、
 * 「el.type === NoFuri」では見分けられなくなり、店名に読みが付いてしまった(12/4)。
 * どの作り直しでも同じになる Symbol.for の目印で見分ける
 */
const NO_FURI = Symbol.for("meshi.noFuri");
(NoFuri as unknown as Record<symbol, boolean>)[NO_FURI] = true;

function isNoFuri(type: unknown): boolean {
  return typeof type === "function" && (type as unknown as Record<symbol, boolean>)[NO_FURI] === true;
}

/**
 * 読みを付けない要素(中に <ruby> を入れられない・入れても意味がない)。
 * ruby は、外側の <Furi> で付けた読みが、中の部品の <Furi> にもう一度渡ってきたとき(children で
 * 受け取って中で囲む部品)に、二重に付けないため
 */
const SKIP_TAGS = new Set(["option", "textarea", "title", "style", "script", "code", "ruby", "rt"]);

/**
 * 読みを付けた文字は1つの <span> にまとめる(ボタンなど flex の中で、漢字とかなが別々の
 * かたまりになって、間にすき間が入らないように)
 */
function rubyText(original: string): ReactNode {
  const text = kidsWords(original);
  const parts = furiParts(text);
  if (parts.every((p) => typeof p === "string")) return text;
  return <span>{parts.map((p, i) =>
    typeof p === "string" ? (
      <Fragment key={i}>{p}</Fragment>
    ) : (
      <ruby key={i}>
        {p.base}
        <rt aria-hidden="true">{p.rt}</rt>
      </ruby>
    ),
  )}</span>;
}

function walk(node: ReactNode): ReactNode {
  if (typeof node === "string") return rubyText(node);
  if (Array.isArray(node)) {
    return node.map((child, i) =>
      typeof child === "string" ? <Fragment key={`f${i}`}>{rubyText(child)}</Fragment> : walk(child),
    );
  }
  if (!isValidElement(node)) return node;
  const el = node as ReactElement<{ children?: ReactNode; "data-furi"?: string }>;
  if (isNoFuri(el.type) || el.props["data-furi"] === "off") return el;
  if (typeof el.type === "string" && SKIP_TAGS.has(el.type)) return el;
  const children = el.props.children;
  if (children === undefined || children === null || typeof children === "function") return el;
  const next = walk(children);
  return Array.isArray(next) ? cloneElement(el, undefined, ...next) : cloneElement(el, undefined, next);
}
