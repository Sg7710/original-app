import { NextResponse } from "next/server";
import type { Store } from "@/types/store";
import { isMockStores } from "@/lib/meshi/dev-mode";
import { MOCK_STORES } from "@/lib/meshi/mock-stores";
import { isValidReach, type Reach } from "@/lib/meshi/reach";
import { gatherRankCandidates } from "@/lib/meshi/rank-search";
import { FAMILY_SEARCH, judgeFamily } from "@/lib/meshi/family-rank";
import { fitsFamily, fitsKids } from "@/lib/meshi/family-deck";

/** AI に聞けなかったとき(時間切れ・エラー)に出す一言。通常の並びには戻さない */
const FAILURE_MESSAGE = "判定に失敗しました。もう一度お試しください";

/**
 * 家族ボタン・こどもモードの店を探して AI で判定する(2つで共通。AI の呼び出しは1回)。
 * 1. 候補店を集める(@/lib/meshi/rank-search。3ジャンルに分けて探す・店内で食べられない店や
 *    居酒屋チェーンを外す・移動時間で外す)
 * 2. AI(Gemini)が familyScore・kidsScore・除外・タグをつける
 * 3. 家族かこどものどちらかに出せる店だけ、判定(Store.family)をつけて返す。
 *    どちらに出すか・並べ方は画面側で決める(@/lib/meshi/family-deck)
 * AI に聞けなかったときは店を返さず、emptyMessage に「判定に失敗しました」を入れる。
 */
export async function POST(request: Request) {
  let body: { lat?: number; lng?: number; mode?: unknown; minutes?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid request body" }, { status: 400 });
  }
  const { lat, lng } = body;
  if (typeof lat !== "number" || typeof lng !== "number") {
    return NextResponse.json({ error: "lat/lng is required" }, { status: 400 });
  }
  if (!isValidReach(body.mode, body.minutes)) {
    return NextResponse.json({ error: "invalid mode/minutes" }, { status: 400 });
  }
  const reach = { mode: body.mode, minutes: body.minutes } as Reach;

  if (isMockStores()) {
    // 開発用: お金をかけずに画面を作るための、それらしい判定
    const stores: Store[] = MOCK_STORES.map((s, i) => ({
      ...s,
      family: {
        familyScore: 95 - i * 6,
        kidsScore: 60 + ((i * 17) % 40),
        familyExcluded: false,
        kidsExcluded: i % 5 === 4,
      },
    }));
    return NextResponse.json({ stores, reach });
  }

  try {
    const { reachable, rawById, log } = await gatherRankCandidates(lat, lng, reach, FAMILY_SEARCH);
    const judged = await judgeFamily(reachable, rawById);
    console.info(`[api/stores/family] ${log}, judged ${judged ? judged.size : "failed"}`);
    if (!judged) return NextResponse.json({ stores: [], reach, emptyMessage: FAILURE_MESSAGE });
    // 判定していない店(候補の上限を超えた分)は出さない
    const stores = reachable
      .filter((s) => judged.has(s.placeId))
      .map((s) => ({ ...s, family: judged.get(s.placeId)! }))
      .filter((s) => fitsFamily(s) || fitsKids(s));
    return NextResponse.json({ stores, reach });
  } catch (err) {
    console.error("[api/stores/family]", err);
    return NextResponse.json({ error: "failed to fetch stores" }, { status: 502 });
  }
}
