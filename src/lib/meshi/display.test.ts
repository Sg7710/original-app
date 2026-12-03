import { describe, expect, it } from "vitest";
import { modeAfterTextSizeChange } from "./display";

describe("modeAfterTextSizeChange", () => {
  it("モードの大きさと同じなら、モードはそのまま", () => {
    expect(modeAfterTextSizeChange("senior", "large")).toBe("senior");
    expect(modeAfterTextSizeChange("standard", "standard")).toBe("standard");
  });
  it("モードの大きさと違えば、モードの選択を外す(custom)", () => {
    expect(modeAfterTextSizeChange("senior", "standard")).toBe("custom");
    expect(modeAfterTextSizeChange("lowVision", "large")).toBe("custom");
  });
  it("すでに custom なら custom のまま", () => {
    expect(modeAfterTextSizeChange("custom", "xlarge")).toBe("custom");
  });
});
