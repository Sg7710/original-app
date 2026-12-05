import { describe, expect, it } from "vitest";
import { modeAfterTextSizeChange, plainPrice, plainTravel } from "./display";

describe("modeAfterTextSizeChange", () => {
  it("モードの大きさと同じなら、モードはそのまま", () => {
    expect(modeAfterTextSizeChange("senior", "large")).toBe("senior");
    expect(modeAfterTextSizeChange("standard", "standard")).toBe("standard");
  });
  it("モードの大きさと違えば、モードの選択を外す(custom)", () => {
    expect(modeAfterTextSizeChange("standard", "large")).toBe("custom");
  });
  it("大きさ以外の変更も含むモード(シニア・見えにくい方)は、大きさを変えても選ばれたまま", () => {
    expect(modeAfterTextSizeChange("lowVision", "large")).toBe("lowVision");
  });
  it("すでに custom なら custom のまま", () => {
    expect(modeAfterTextSizeChange("custom", "xlarge")).toBe("custom");
  });
});

describe("シニアモードの書き方", () => {
  it("値段を記号を使わずに書く", () => {
    expect(plainPrice("¥1,000〜2,000")).toBe("1,000〜2,000円");
    expect(plainPrice("¥1〜1,000")).toBe("1,000円まで");
    expect(plainPrice("¥10,000〜")).toBe("10,000円から");
  });
  it("金額がなく ¥ の数だけのときは、言葉で言う(「円」だけにしない)", () => {
    expect(plainPrice("¥")).toBe("値段は安め");
    expect(plainPrice("¥¥")).toBe("値段はふつう");
    expect(plainPrice("¥¥¥")).toBe("値段は高め");
  });
  it("移動時間を文章で書く", () => {
    expect(plainTravel("徒歩約5分")).toBe("歩いて約5分");
    expect(plainTravel("自転車約3分")).toBe("自転車で約3分");
    expect(plainTravel("車約1時間5分")).toBe("車で約1時間5分");
  });
  it("シニアは大きさだけ変えても、シニアのまま", () => {
    expect(modeAfterTextSizeChange("senior", "standard")).toBe("senior");
    expect(modeAfterTextSizeChange("senior", "xlarge")).toBe("senior");
  });
});
