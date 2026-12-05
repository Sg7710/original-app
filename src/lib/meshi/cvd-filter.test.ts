import { describe, expect, it } from "vitest";
import { correctionMatrix, feColorMatrixValues, simulationMatrix, type CvdStrength } from "./cvd-filter";

type V = [number, number, number];
const apply = (m: number[][], v: V): V =>
  m.map((row) => Math.min(1, Math.max(0, row[0] * v[0] + row[1] * v[1] + row[2] * v[2]))) as V;
const dist = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// 料理写真にありそうな赤(トマト)と緑(レタス)、青と黄緑(リニア RGB)
const RED: V = [0.6, 0.05, 0.03];
const GREEN: V = [0.1, 0.35, 0.05];
const BLUE: V = [0.05, 0.1, 0.6];
const TEAL: V = [0.05, 0.35, 0.3];

describe("写真の色補正(Daltonization)", () => {
  for (const strength of ["weak", "medium", "strong"] as CvdStrength[]) {
    it(`P型・D型(${strength}): 補正すると、見えにくい人にとって赤と緑の差が大きくなる`, () => {
      for (const kind of ["protan", "deutan"] as const) {
        const sim = simulationMatrix(kind, strength);
        const c = correctionMatrix(kind, strength);
        const before = dist(apply(sim, RED), apply(sim, GREEN));
        const after = dist(apply(sim, apply(c, RED)), apply(sim, apply(c, GREEN)));
        expect(after, kind).toBeGreaterThan(before);
      }
    });
  }

  it("T型: 補正すると、青と青緑の差が大きくなる", () => {
    const sim = simulationMatrix("tritan", "strong");
    const c = correctionMatrix("tritan", "strong");
    const before = dist(apply(sim, BLUE), apply(sim, TEAL));
    const after = dist(apply(sim, apply(c, BLUE)), apply(sim, apply(c, TEAL)));
    expect(after).toBeGreaterThan(before);
  });

  it("「分からない」は P型と D型の両方で差が大きくなる", () => {
    const c = correctionMatrix("unknown", "medium");
    for (const kind of ["protan", "deutan"] as const) {
      const sim = simulationMatrix(kind, "medium");
      const before = dist(apply(sim, RED), apply(sim, GREEN));
      const after = dist(apply(sim, apply(c, RED)), apply(sim, apply(c, GREEN)));
      expect(after, kind).toBeGreaterThan(before);
    }
  });

  it("灰色(赤緑青が同じ)はほとんど変わらない", () => {
    const c = correctionMatrix("deutan", "strong");
    const g = apply(c, [0.5, 0.5, 0.5]);
    expect(dist(g, [0.5, 0.5, 0.5])).toBeLessThan(0.02);
  });

  it("feColorMatrix の値は 20 個", () => {
    expect(feColorMatrixValues(correctionMatrix("protan", "medium")).split(" ")).toHaveLength(20);
  });
});
