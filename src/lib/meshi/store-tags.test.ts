import { describe, expect, it } from "vitest";
import type { StoreTags } from "@/types/store";
import { displayTags, keepEvidenced, sanitizeTagResults } from "./store-tags";

function reply(item: Record<string, unknown>) {
  return {
    results: [
      { place_id: "s0", specialty: null, experience: [], atmosphere: [], caution: [], ...item },
    ],
  };
}

describe("sanitizeTagResults", () => {
  it("一覧にない値は捨てる", () => {
    const tags = sanitizeTagResults(
      reply({
        experience: ["回転レーン", "タッチパネル"],
        atmosphere: ["駐車場", "個室"],
        caution: ["量が多い", "行列あり"],
      }),
    )!.get("s0")!;
    expect(tags.experience).toEqual(["回転レーン"]);
    expect(tags.atmosphere).toEqual(["個室"]);
    expect(tags.caution).toEqual(["行列あり"]);
  });
  it("8文字を超える名物・売りは捨てる", () => {
    expect(sanitizeTagResults(reply({ specialty: "厚切りとんかつ" }))!.get("s0")!.specialty).toBe(
      "厚切りとんかつ",
    );
    expect(
      sanitizeTagResults(reply({ specialty: "とても大きな厚切りとんかつ" }))!.get("s0")!.specialty,
    ).toBeNull();
  });
  it("料金の言葉が入った名物・売りは捨てる", () => {
    expect(sanitizeTagResults(reply({ specialty: "ご飯無料" }))!.get("s0")!.specialty).toBeNull();
  });
  it("数の上限(体験・雰囲気は2つ、注意は1つ)と、静か・にぎやかの両方は先の方だけ", () => {
    const tags = sanitizeTagResults(
      reply({
        experience: ["食べ放題", "飲み放題", "ドリンクバー"],
        atmosphere: ["にぎやか", "静か"],
      }),
    )!.get("s0")!;
    expect(tags.experience).toEqual(["食べ放題", "飲み放題"]);
    expect(tags.atmosphere).toEqual(["にぎやか"]);
  });
  it("形が違う返事は null", () => {
    expect(sanitizeTagResults({ results: [{ place_id: "s0" }] })).toBeNull();
    expect(sanitizeTagResults("oops")).toBeNull();
  });
});

const TAGS: StoreTags = {
  specialty: "窯焼きピザ",
  experience: ["食べ放題", "ドリンクバー"],
  atmosphere: ["個室", "静か"],
  caution: ["行列あり"],
};

describe("displayTags", () => {
  it("ふつう: 名物 → 体験 → 雰囲気 の順で最大3つ", () => {
    expect(displayTags(TAGS, false, "normal").good).toEqual(["窯焼きピザ", "食べ放題", "ドリンクバー"]);
  });
  it("家族: 体験 → 雰囲気 → 名物", () => {
    expect(displayTags(TAGS, false, "family").good).toEqual(["食べ放題", "ドリンクバー", "個室"]);
  });
  it("シニア: 雰囲気 → 名物 → 体験", () => {
    expect(displayTags(TAGS, false, "senior").good).toEqual(["個室", "静か", "窯焼きピザ"]);
  });
  it("注意タグは別枠で1つ。現金のみと行列ありの両方なら現金のみ", () => {
    expect(displayTags(TAGS, false, "normal").caution).toBe("行列あり");
    expect(displayTags(TAGS, true, "normal").caution).toBe("現金のみ");
  });
  it("AI のタグがない・失敗したときは、現金のみだけ", () => {
    expect(displayTags(null, true, "normal")).toEqual({ good: [], caution: "現金のみ" });
    expect(displayTags(null, false, "normal")).toEqual({ good: [], caution: null });
  });
});

describe("keepEvidenced", () => {
  const base = {
    primaryType: null,
    editorialSummary: null,
    reviewSummary: null,
    servesBeer: null,
    servesWine: null,
    servesDessert: null,
    menuForChildren: null,
    goodForGroups: null,
    reservable: null,
  };
  const tags: StoreTags = {
    specialty: null,
    experience: ["食べ放題"],
    atmosphere: ["座敷"],
    caution: ["行列あり"],
  };
  it("口コミ1件だけのタグは捨て、2件以上なら残す", () => {
    const kept = keepEvidenced(tags, {
      ...base,
      reviews: ["座敷があった", "昼は並んだ", "30分並んで入った", "ランチが食べ放題"],
    });
    expect(kept.atmosphere).toEqual([]);
    expect(kept.experience).toEqual([]);
    expect(kept.caution).toEqual(["行列あり"]);
  });
  it("説明に書いてあれば1回でも残す", () => {
    const kept = keepEvidenced(tags, { ...base, editorialSummary: "座敷席がある老舗", reviews: [] });
    expect(kept.atmosphere).toEqual(["座敷"]);
  });
  it("口コミのまとめに書いてあれば1回でも残す", () => {
    const kept = keepEvidenced(tags, {
      ...base,
      reviewSummary: "昼どきは行列ができることもある人気店です。",
      reviews: [],
    });
    expect(kept.caution).toEqual(["行列あり"]);
    expect(kept.atmosphere).toEqual([]);
  });
});
