import { describe, expect, it } from "vitest";
import type { FamilyJudge, Store } from "@/types/store";
import { familyDeck, kidsDeck } from "./family-deck";
import { familyChainMarks, isFamilyExcludedChain } from "@/lib/data/family-chains";

function store(id: string, family: Partial<FamilyJudge> | null): Store {
  return {
    placeId: id,
    name: id,
    genre: "",
    price: null,
    priceTier: null,
    photoUrl: "",
    photoAttribution: "",
    photos: [],
    lat: 0,
    lng: 0,
    walkMinutes: null,
    opensAt: null,
    openNow: true,
    closesAt: null,
    websiteUrl: null,
    ...(family
      ? {
          family: {
            familyScore: 0,
            kidsScore: 0,
            familyExcluded: false,
            kidsExcluded: false,
            ...family,
          },
        }
      : {}),
  };
}

describe("familyDeck", () => {
  it("familyScore 60以上で、除外されていない店だけを familyScore の高い順に", () => {
    const deck = familyDeck([
      store("a", { familyScore: 70 }),
      store("b", { familyScore: 59 }),
      store("c", { familyScore: 90 }),
      store("d", { familyScore: 95, familyExcluded: true }),
      store("e", null),
    ]);
    expect(deck.map((s) => s.placeId)).toEqual(["c", "a"]);
    expect(deck[0].highlight).toBe("👨‍👩‍👧 家族向き");
  });
});

describe("kidsDeck", () => {
  it("kidsExcluded でなく familyScore 50以上の店を kidsScore の高い順に", () => {
    const deck = kidsDeck([
      store("a", { familyScore: 50, kidsScore: 60 }),
      store("b", { familyScore: 49, kidsScore: 99 }),
      store("c", { familyScore: 80, kidsScore: 90 }),
      store("d", { familyScore: 90, kidsScore: 95, kidsExcluded: true }),
    ]);
    expect(deck.map((s) => s.placeId)).toEqual(["c", "a"]);
  });
  it("家族で除外された店は、子ども向けにも出さない", () => {
    expect(kidsDeck([store("a", { familyScore: 80, kidsScore: 80, familyExcluded: true })])).toEqual(
      [],
    );
  });
});

describe("family-chains", () => {
  it("チェーン店の印", () => {
    expect(familyChainMarks("くら寿司 福井店")).toEqual({
      isFamilyChain: true,
      hasKidsDeal: false,
      isKidsPopularChain: true,
    });
    expect(familyChainMarks("焼肉きんぐ 福井店").hasKidsDeal).toBe(true);
    expect(familyChainMarks("個人の洋食屋")).toEqual({
      isFamilyChain: false,
      hasKidsDeal: false,
      isKidsPopularChain: false,
    });
  });
  it("居酒屋チェーンと快活CLUBは外す。串カツ田中・串家物語は外さない", () => {
    expect(isFamilyExcludedChain("串カツ田中 福井駅前店")).toBe(false);
    expect(isFamilyExcludedChain("串家物語 福井店")).toBe(false);
    expect(isFamilyExcludedChain("快活CLUB 福井店")).toBe(true);
    expect(isFamilyExcludedChain("サイゼリヤ")).toBe(false);
    expect(isFamilyExcludedChain("鳥貴族 福井店")).toBe(true);
  });
});
