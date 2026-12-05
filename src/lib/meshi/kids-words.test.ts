import { describe, expect, it } from "vitest";
import { kidsWords } from "./kids-words";

describe("こどもモードのやさしい言葉", () => {
  it("長い言い方を先に置きかえる", () => {
    expect(kidsWords("現在地を取得しました")).toBe("今いる場所が分かりました");
    expect(kidsWords("予算の上限")).toBe("使うお金");
    expect(kidsWords("徒歩約4分 / ¥¥")).toBe("歩いて約4分 / ¥¥");
  });

  it("置きかえた言葉をもう一度置きかえない", () => {
    expect(kidsWords("探す条件")).toBe("探しかた");
    expect(kidsWords("保存中…")).toBe("決めています…");
  });

  it("文ごと書きかえる", () => {
    expect(kidsWords("価格が分からないお店（グレー）は、予算に関係なく表示します。")).toBe(
      "ねだんが分からないお店（グレー）は、いつも出します。",
    );
  });

  it("一覧にない文字はそのまま", () => {
    expect(kidsWords("スワイプ")).toBe("スワイプ");
  });
});
