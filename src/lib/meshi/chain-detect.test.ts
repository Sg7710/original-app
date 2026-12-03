import { describe, expect, it } from "vitest";
import type { Store } from "@/types/store";
import { chainBaseName, chainTag, detectChains, keepChainStores, siteDomain } from "./chain-detect";

const store = (placeId: string, name: string, websiteUri?: string) => ({
  placeId,
  name,
  websiteUri,
});

describe("chainBaseName", () => {
  it("支店名とかっこ書きを取る", () => {
    expect(chainBaseName("スシロー 福井米松店")).toBe("スシロー");
    expect(chainBaseName("スターバックス コーヒー 福井駅前店")).toBe("スターバックス コーヒー");
    expect(chainBaseName("やきとりの名門 秋吉(福井駅前店)")).toBe("やきとりの名門 秋吉");
  });
  it("1語だけの名前はそのまま", () => {
    expect(chainBaseName("てっぺい")).toBe("てっぺい");
    expect(chainBaseName("本店")).toBe("本店");
  });
});

describe("siteDomain", () => {
  it("www を取ったドメインを返す", () => {
    expect(siteDomain("https://www.sushiro.co.jp/")).toBe("sushiro.co.jp");
    expect(siteDomain("https://www.sushiro.co.jp/index.html")).toBe("sushiro.co.jp");
    expect(siteDomain("https://aoi-group.jp")).toBe("aoi-group.jp");
  });
  it("トップページ以外のページは null(商業施設のサイトの店ごとのページなど)", () => {
    expect(siteDomain("https://minie-fukui.com/shop/pid3251/")).toBeNull();
    expect(siteDomain("https://www.sushiro.co.jp/shop/123")).toBeNull();
  });
  it("共通のサイト・壊れた URL・空は null", () => {
    expect(siteDomain("https://www.instagram.com/shop_a/")).toBeNull();
    expect(siteDomain("https://shop-a.wixsite.com/home")).toBeNull();
    expect(siteDomain("https://www.lumine.ne.jp/est/shop/1")).toBeNull();
    expect(siteDomain("not a url")).toBeNull();
    expect(siteDomain(undefined)).toBeNull();
  });
});

describe("detectChains", () => {
  it("リストにある店は、リストの名前とカテゴリで判定する", () => {
    const r = detectChains([store("a", "スシロー 福井米松店"), store("b", "てっぺい")]);
    expect(r.get("a")).toEqual({ chainName: "スシロー", category: "回転寿司", source: "list" });
    expect(r.has("b")).toBe(false);
    expect(chainTag(r.get("a")!)).toBe("スシロー／回転寿司");
  });

  it("リストにない店も、同じ名前が2軒以上あればチェーン店", () => {
    const r = detectChains([
      store("a", "くるくる寿司 ほがらか亭"),
      store("b", "ふくい屋 福井駅前店"),
      store("c", "ふくい屋 鯖江店"),
    ]);
    expect(r.get("b")).toEqual({ chainName: "ふくい屋", category: "チェーン店", source: "auto" });
    expect(r.get("c")?.source).toBe("auto");
    expect(r.has("a")).toBe(false);
  });

  it("名前が違っても、公式サイトのドメインが同じならチェーン店", () => {
    const r = detectChains([
      store("a", "麺屋あおい 本町", "https://www.aoi-group.jp/"),
      store("b", "和食あおい", "https://aoi-group.jp"),
      store("c", "ひとりのお店", "https://hitori.example.jp/"),
    ]);
    expect(r.get("a")?.category).toBe("チェーン店");
    expect(r.get("b")?.category).toBe("チェーン店");
    expect(r.has("c")).toBe(false);
  });

  it("同じ商業施設に入っている別々の店は、チェーン店にしない", () => {
    const r = detectChains([
      store("a", "越 -etsu-", "https://minie-fukui.com/shop/pid3251/"),
      store("b", "福井駅前ラーメン麺匠麦之助", "https://minie-fukui.com/shop/pid3246/"),
    ]);
    expect(r.size).toBe(0);
  });

  it("共通のサイト(Instagram など)が同じだけではチェーン店にしない", () => {
    const r = detectChains([
      store("a", "喫茶ひだまり", "https://www.instagram.com/hidamari/"),
      store("b", "バルあかり", "https://www.instagram.com/akari/"),
    ]);
    expect(r.size).toBe(0);
  });

  it("ありふれた名前・短すぎる名前が重なっても、チェーン店にしない", () => {
    const r = detectChains([
      store("a", "カフェ 福井店"),
      store("b", "カフェ 鯖江店"),
      store("c", "居酒屋"),
      store("d", "居酒屋"),
      store("e", "AB"),
      store("f", "AB"),
    ]);
    expect(r.size).toBe(0);
  });

  it("同じ店が2回入っていても、2軒とは数えない", () => {
    const r = detectChains([store("a", "ふくい屋 福井駅前店"), store("a", "ふくい屋 福井駅前店")]);
    expect(r.size).toBe(0);
  });

  it("先頭一致のチェーン(ガスト)は、ガストロパブを外さない", () => {
    const r = detectChains([store("a", "ガスト 福井店"), store("b", "ガストロパブ ABC")]);
    expect(r.get("a")?.chainName).toBe("ガスト");
    expect(r.has("b")).toBe(false);
  });
});

describe("keepChainStores", () => {
  const card = (
    placeId: string,
    name: string,
    minutes: number | undefined,
    websiteUrl: string | null = null,
  ) =>
    ({ placeId, name, websiteUrl, travelMinutes: minutes, walkMinutes: null }) as unknown as Store;

  it("チェーン店だけを残し、タグと帯をつけて、近い順に並べる", () => {
    const result = keepChainStores([
      card("a", "スシロー 福井米松店", 12),
      card("b", "てっぺい", 3),
      card("c", "ヨーロッパ軒 総本店", 5),
      card("d", "ふくい屋 福井駅前店", 8),
      card("e", "ふくい屋 鯖江店", undefined),
    ]);
    expect(result.map((s) => s.placeId)).toEqual(["c", "d", "a", "e"]);
    expect(result[0].tags).toEqual(["ヨーロッパ軒／地域チェーン"]);
    expect(result[1].tags).toEqual(["ふくい屋／チェーン店"]);
    expect(result[2].tags).toEqual(["スシロー／回転寿司"]);
    expect(result.every((s) => s.highlight === "🏪 チェーン店")).toBe(true);
  });

  it("同じ店が複数のキーワードで取れても1件にまとめる(自分自身と同じ名前でチェーンにしない)", () => {
    const result = keepChainStores([
      card("a", "スシロー 福井米松店", 12),
      card("a", "スシロー 福井米松店", 12),
      card("b", "ひとりのお店 本町店", 4),
      card("b", "ひとりのお店 本町店", 4),
    ]);
    expect(result.map((s) => s.placeId)).toEqual(["a"]);
  });

  it("チェーン店がなければ空", () => {
    expect(keepChainStores([card("b", "てっぺい", 3)])).toEqual([]);
  });
});
