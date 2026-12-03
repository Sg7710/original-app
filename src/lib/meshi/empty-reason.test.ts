import { describe, expect, it } from "vitest";
import { closedHoursReason } from "./empty-reason";

/** 日本時間の「時:分」の時刻(2026-12-03) */
const jst = (h: number, m = 0) => Date.UTC(2026, 11, 3, h - 9, m);

describe("closedHoursReason", () => {
  it("お昼休み(14:30〜17:00)", () => {
    expect(closedHoursReason(jst(15, 30))).toContain("お昼休み");
    expect(closedHoursReason(jst(14, 29))).toBeNull();
    expect(closedHoursReason(jst(17, 0))).toBeNull();
  });
  it("夜遅く(22時〜5時)・朝早く(5時〜7時)", () => {
    expect(closedHoursReason(jst(23))).toContain("夜遅く");
    expect(closedHoursReason(jst(2))).toContain("夜遅く");
    expect(closedHoursReason(jst(6))).toContain("朝早く");
  });
  it("ふつうの時間は null", () => {
    expect(closedHoursReason(jst(12))).toBeNull();
    expect(closedHoursReason(jst(19))).toBeNull();
  });
});
