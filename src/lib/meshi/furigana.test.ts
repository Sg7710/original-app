import { describe, expect, it } from "vitest";
import { furiParts, kanjiWithoutReading, READINGS } from "./furigana";

describe("フリガナ", () => {
  it("長い言葉から先に当てはめ、送りがなはそのまま出す", () => {
    expect(furiParts("お店を見送る")).toEqual([
      "お",
      { base: "店", rt: "みせ" },
      "を",
      { base: "見送", rt: "みおく" },
      "る",
    ]);
  });

  it("後ろのかなで読みを分ける(行く・行列)", () => {
    expect(furiParts("行列")).toEqual([{ base: "行列", rt: "ぎょうれつ" }]);
    expect(furiParts("行く")).toEqual([{ base: "行", rt: "い" }, "く"]);
  });

  it("漢字のないところ・読みのない漢字はそのまま", () => {
    expect(furiParts("スワイプ 5")).toEqual(["スワイプ 5"]);
    expect(kanjiWithoutReading("福井で探す")).toEqual(["福井"]);
  });

  it("一覧のキーは漢字で始まる", () => {
    for (const k of Object.keys(READINGS)) expect(k, k).toMatch(/^[一-鿿々]/);
  });
});
