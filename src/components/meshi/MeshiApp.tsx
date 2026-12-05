"use client";

import { useEffect, useMemo, useState } from "react";
import { useFavorites } from "@/hooks/useFavorites";
import { LIKE_HISTORY_DAYS, useLikeHistory } from "@/hooks/useLikeHistory";
import { useLocation } from "@/hooks/useLocation";
import { setTravelOrigin } from "@/hooks/useTravelTime";
import { useOnboarding } from "@/hooks/useOnboarding";
import { usePassHistory } from "@/hooks/usePassHistory";
import { useStores } from "@/hooks/useStores";
import { useKidsStores } from "@/hooks/useKidsStores";
import { useStoreTags } from "@/hooks/useStoreTags";
import { displayTags, type TagOrder } from "@/lib/meshi/store-tags";
import { useAccount } from "@/hooks/useAccount";
import { nextMinutes, reachLabel, type Reach, type TravelMinutes } from "@/lib/meshi/reach";
import { orderForDeck } from "@/lib/meshi/derived";
import { deckKind } from "@/lib/meshi/open-status";
import type { Store } from "@/types/store";
import { FRAME_CLASS } from "./frame";
import { LocationPermission } from "./LocationPermission";
import { OnboardingChoice } from "./OnboardingChoice";
import { PracticeTutorial } from "./PracticeTutorial";
import { Header } from "./Header";
import { SwipeTab } from "./SwipeTab";
import { FavListTab } from "./FavListTab";
import { BottomTabBar, type Tab } from "./BottomTabBar";
import { SettingsPanel } from "./SettingsPanel";
import { ConditionsSheet } from "./SearchConditions";
import { EMPTY_GRILL_CHAT, GrillTab, type GrillChat } from "./GrillTab";
import type { GrillConditions } from "@/lib/meshi/grill";
import { QUICK_PICKS, quickPickStoresNoun, type QuickPickId } from "@/lib/meshi/quick-picks";
import { closedHoursReason } from "@/lib/meshi/empty-reason";
import { quickPicksForMode } from "@/lib/meshi/display";
import { useSeniorWords } from "@/hooks/useDisplayMode";
import { fetchGrillStores, fetchQuickPickStores } from "@/lib/meshi/deck-fetch";
import { QuickPickBar } from "./QuickPickBar";
import { Furi } from "@/components/Furi";

type Stage = "location" | "choice" | "app";
// lap1 = 1周目(全件ランダム順)、confirm = 「もう一度見ますか」、
// lap2 = 2周目(1回だけパスされた店のみ)、done = その日は以上
type SwipePhase = "lap1" | "confirm" | "lap2" | "done";

/** 山を作り直したことが分かるように、山ごとに新しい番号をつける。 */
function newDeckId(): number {
  return Date.now();
}

/**
 * Grill me や上のボタン(モーニングなど)で作った、条件に合うお店だけの山。
 * あるあいだはスワイプがこの店で動く。conditions と quickPick のどちらか一方が入る。
 */
interface GrillDeck {
  id: number;
  /** Grill me で作った山の条件 */
  conditions: GrillConditions | null;
  /** 上のボタンで作った山のボタン */
  quickPick: QuickPickId | null;
  stores: Store[];
  /** この山を探した「移動手段＋何分」 */
  reach: Reach;
  /** 0件のときに見出しに出す理由(地元で場所が分からなかったときなど。なければいつもの文) */
  emptyMessage?: string;
  /** 範囲を広げて探し直したか(上のボタンの山は、広げるのを1回だけにする) */
  widened?: boolean;
}

function CenteredMessage({
  title,
  body,
  footer,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}: {
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  /** 下に出すもの(タブバー)。お店が見つからないときも食べたいリストへ行けるように */
  footer?: React.ReactNode;
}) {
  return (
    <Furi>
      <div className={FRAME_CLASS}>
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-8 text-center">
          <h2 className="text-lg font-bold text-text-primary">{title}</h2>
          {body && <p className="text-sm text-text-secondary">{body}</p>}
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="mt-4 h-12 rounded-full bg-accent px-6 text-sm font-bold text-text-primary"
            >
              {actionLabel}
            </button>
          )}
          {secondaryLabel && onSecondary && (
            <button
              type="button"
              onClick={onSecondary}
              className="h-12 rounded-full border border-card-border px-6 text-sm font-bold text-text-primary"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
        {footer}
      </div>
    </Furi>
  );
}

export function MeshiApp() {
  // 投票ページの「アプリに戻る」(/?tab=list)から来たら、食べたいリストの「リスト」タブを開く。
  const [openListFirst] = useState(
    () =>
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("tab") === "list",
  );
  const [tab, setTab] = useState<Tab>(openListFirst ? "fav" : "swipe");
  // 読み込み直したときにまたリストから始まらないよう、URLの ?tab=list は消しておく
  useEffect(() => {
    if (openListFirst) window.history.replaceState(null, "", window.location.pathname);
  }, [openListFirst]);
  const [idx, setIdx] = useState(0);
  const [showTutorial, setShowTutorial] = useState(false);
  const [conditionsOpen, setConditionsOpen] = useState(false);
  const [phase, setPhase] = useState<SwipePhase>("lap1");
  const [lap2List, setLap2List] = useState<Store[]>([]);
  // この起動中にスワイプした店。条件を変えて探し直したとき、これらは山に入れない。
  const [swiped, setSwiped] = useState<ReadonlySet<string>>(new Set());
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set());

  const account = useAccount();
  // シニアモードの言葉の置きかえ(「いつものスワイプ」→「いつもの探し方」など)
  const w = useSeniorWords();
  const { maxPriceTier: settingsPriceTier, deckKinds } = account.settings;
  // Grill me の会話はタブを切り替えても残す。
  const [grillChat, setGrillChat] = useState<GrillChat>(EMPTY_GRILL_CHAT);
  const [grill, setGrill] = useState<GrillDeck | null>(null);
  // Grill me の条件のまま、範囲を広げて探し直している途中か
  const [grillWidening, setGrillWidening] = useState(false);
  const [grillWidenError, setGrillWidenError] = useState(false);
  // 上のボタンで探している途中のボタンと、探せなかったときの一言
  const [quickLoading, setQuickLoading] = useState<QuickPickId | null>(null);
  const [quickError, setQuickError] = useState<string | null>(null);
  // Grill me で予算の話が出たらそれを使い、出なければ設定の予算のまま。
  const maxPriceTier = grill?.conditions?.maxPriceTier ?? settingsPriceTier;
  const kindsKey = `${+deckKinds.open}${+deckKinds.opensSoon}${+deckKinds.closesSoon}`;
  // 「もっとお店を見てみよう」で今回だけ延ばした時間。設定は変えない。
  // 設定画面で移動手段・時間を選び直したら、そちらを優先して解除する。
  const [minutesOverride, setMinutesOverride] = useState<TravelMinutes | null>(null);
  const settingsReachKey = `${account.settings.travelMode}:${account.settings.travelMinutes}`;
  const [lastSettingsReach, setLastSettingsReach] = useState(settingsReachKey);
  if (settingsReachKey !== lastSettingsReach) {
    setLastSettingsReach(settingsReachKey);
    setMinutesOverride(null);
  }
  const reach = useMemo<Reach>(
    () => ({
      mode: account.settings.travelMode,
      minutes: minutesOverride ?? account.settings.travelMinutes,
    }),
    [account.settings.travelMode, account.settings.travelMinutes, minutesOverride],
  );
  const { status: locationStatus, coords, request } = useLocation();
  const searchCoords = locationStatus === "granted" ? coords : null;
  // お店までの時間(Google の道の時間)は、この場所から計算する。
  useEffect(() => {
    setTravelOrigin(searchCoords);
  }, [searchCoords]);
  // 保存済みの設定を読み終えるまで検索しない(既定値で1回、設定値でもう1回、と二重に払わないため)。
  // こどもモードは、さがす画面の山を「家族・こどもの AI 判定」の子ども向きの店にする
  // (使わない方は探さない = お金がかからない)
  const kids = account.settings.displayMode === "kids";
  const normalSearch = useStores(kids ? null : searchCoords, account.loaded ? reach : null);
  const kidsSearch = useKidsStores(kids ? searchCoords : null, account.loaded ? reach : null);
  const search = kids ? kidsSearch : normalSearch;
  const deckStores = grill ? grill.stores : search.stores;
  // 「もっとお店を見てみよう」で延ばす次の時間(徒歩10分 → 15分)
  const nextReachMinutes = nextMinutes(reach);
  // Grill me・上のボタンの山も、ボタンで1段階ずつ延ばす
  // AI 判定ボタン(デート・飲み)は範囲が決まっているので広げない
  // 上のボタン(モーニング・デート・地元など)の山は、範囲を広げるのを1回だけにする
  const grillNextMinutes =
    grill && !(grill.quickPick && grill.widened) ? nextMinutes(grill.reach) : null;
  const grillNextReach: Reach | null =
    grill && grillNextMinutes ? { ...grill.reach, minutes: grillNextMinutes } : null;
  const {
    favorites,
    loaded: favoritesLoaded,
    addFavorite,
    removeFavorite,
    toggleFavorite,
  } = useFavorites();
  const { history: likeHistory, recordLike } = useLikeHistory();
  const { seen: onboardingSeen, markSeen } = useOnboarding();
  const { getPassCount, recordPass } = usePassHistory();

  // 「食べたい」(直近7日のいいね)か「自分」に入っている店はスワイプに出さない。
  // 山を作った時点の状態で決める: スワイプ中にいいねした店をその場で抜くと、
  // 山の並びがずれて次のカードが飛ばされるため。
  const favoriteIdsNow = () => {
    const since = Date.now() - LIKE_HISTORY_DAYS * 86_400_000;
    const ids = new Set(favorites.map((f) => f.placeId));
    for (const e of likeHistory) if (e.likedAt >= since) ids.add(e.placeId);
    return ids;
  };
  const [hiddenFavorites, setHiddenFavorites] = useState<ReadonlySet<string>>(favoriteIdsNow);
  // 山を作った時刻。営業中・まもなく開店などの種類は、この時刻で決める。
  const [deckBuiltAt, setDeckBuiltAt] = useState(() => Date.now());
  const [deckSource, setDeckSource] = useState(search.stores);
  if (search.stores !== deckSource) {
    setDeckSource(search.stores);
    setDeckBuiltAt(() => Date.now());
    setHiddenFavorites(favoriteIdsNow());
  }
  // 「自分」のリストを Supabase から読み終える前に山を作っていたら、まだ1枚も
  // スワイプしていないうちに限って、読み終えたリストで作り直す。
  const [deckSawFavorites, setDeckSawFavorites] = useState(favoritesLoaded);
  if (favoritesLoaded && !deckSawFavorites) {
    setDeckSawFavorites(true);
    if (idx === 0) setHiddenFavorites(favoriteIdsNow());
  }

  // 条件(距離・予算)や探す場所が変わったら、スワイプ済みの店を除いて山を作り直す。
  const placeKey = searchCoords ? `${searchCoords.lat},${searchCoords.lng}` : "";
  const conditionKey = `${reach.mode}${reach.minutes}:${maxPriceTier}:${kindsKey}:${placeKey}:${grill?.id ?? ""}:${kids ? "kids" : ""}`;
  const [appliedKey, setAppliedKey] = useState(conditionKey);
  if (conditionKey !== appliedKey) {
    // 距離が変わると探し直しの読み込み画面になるので、条件シートは閉じておく。
    if (conditionKey.split(":")[0] !== appliedKey.split(":")[0]) setConditionsOpen(false);
    setAppliedKey(conditionKey);
    setExcluded(swiped);
    setDeckBuiltAt(() => Date.now());
    setHiddenFavorites(favoriteIdsNow());
    setIdx(0);
    setPhase("lap1");
  }

  // 1周目の並び: 営業中を先に(シャッフル。Grill me は気分に近い順のまま)、まもなく開店の店をあとに。
  // 価格が分からない店(priceTier なし)は予算に関係なく残す。
  // 「スワイプに出すお店」(営業中・まもなく開店・まもなく閉店)で選ばれた種類だけ出す。
  // いつものスワイプでは、もうスワイプした店・食べたいに入れた店は出さない。
  // 上のボタン(デート・飲みなど)や Grill me の山は、目的を決めて探しているので、見たことのある店も
  // はじかずに後ろに並べる(はじくと、いつものスワイプで見た店ばかりのときに「以上です」になってしまう)。
  // いつものスワイプでも、距離などを変えて探し直したら、もうスワイプした店しかなかったときは、
  // その店をもう一度出す(何も出ずに「以上です」にならないように。食べたいに入れた店は出さない)。
  // こどもモードの山も、子ども向きの店にしぼって子ども向きの順に並べているので同じ扱いにする
  const isSpecialDeck = grill !== null || kids;
  const lap1List = useMemo(() => {
    const seen = (s: Store) => excluded.has(s.placeId) || hiddenFavorites.has(s.placeId);
    const fits = deckStores.filter((s) => {
      const kind = deckKind(s, deckBuiltAt);
      return (
        kind !== null &&
        deckKinds[kind] &&
        (maxPriceTier === null || s.priceTier === null || s.priceTier <= maxPriceTier)
      );
    });
    const unseen = fits.filter((s) => !seen(s));
    const ordered = isSpecialDeck
      ? [...unseen, ...fits.filter((s) => seen(s))]
      : unseen.length > 0
        ? unseen
        : fits.filter((s) => !hiddenFavorites.has(s.placeId));
    return orderForDeck(ordered, !isSpecialDeck);
    // deckKinds は kindsKey で見る(中身が同じなら作り直さない)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckStores, excluded, hiddenFavorites, maxPriceTier, kindsKey, deckBuiltAt, isSpecialDeck]);
  const currentList = phase === "lap2" ? lap2List : lap1List;

  // ひとことタグ: これから見るカードの順に、裏で AI に頼む(こどもモードは出さないので頼まない)
  const upcomingStores = useMemo(() => currentList.slice(idx), [currentList, idx]);
  const storeTagsFor = useStoreTags(upcomingStores, searchCoords, !kids);
  // モードごとに、優先する分類を前に出す(家族ボタン: 体験・雰囲気、シニア: 雰囲気)
  const tagOrder: TagOrder =
    grill?.quickPick === "family"
      ? "family"
      : account.settings.displayMode === "senior"
        ? "senior"
        : "normal";
  const oneLinersFor = kids
    ? undefined
    : (s: Store) => displayTags(storeTagsFor(s.placeId), s.cashOnly === true, tagOrder);

  // Freeze "is this a returning visitor" the first time we know it, so later
  // markSeen() calls can't flip this mid-flow.
  const [isReturningVisitor, setIsReturningVisitor] = useState<boolean | null>(null);
  if (isReturningVisitor === null && onboardingSeen !== undefined) {
    setIsReturningVisitor(onboardingSeen);
  }

  // 投票ページから戻ってきたときは、現在地の画面で待たせずにいきなり食べたいリストを出す
  // (現在地は下の effect で裏で取る)。
  const [stage, setStage] = useState<Stage>(openListFirst ? "app" : "location");
  useEffect(() => {
    if (openListFirst) request();
  }, [openListFirst, request]);
  if (stage === "location" && locationStatus === "granted") {
    setStage(isReturningVisitor ? "app" : "choice");
  }

  if (isReturningVisitor === null) {
    return <div className={FRAME_CLASS} />;
  }

  if (stage === "location") {
    return (
      <LocationPermission
        status={locationStatus}
        onRequest={request}
        autoStart={isReturningVisitor}
      />
    );
  }

  if (stage === "choice") {
    return (
      <OnboardingChoice
        onChoose={(wantsTutorial) => {
          markSeen();
          setShowTutorial(wantsTutorial);
          setStage("app");
        }}
      />
    );
  }

  // 使い方の練習は専用の画面。お店の検索の状態に関係なく、これだけを出す。
  if (showTutorial) {
    return (
      <Furi>
        <div className={FRAME_CLASS}>
          <PracticeTutorial
            onDone={() => {
              setShowTutorial(false);
              setTab("swipe");
            }}
          />
        </div>
      </Furi>
    );
  }

  const openSettings = () => setTab("profile");
  // 1段階広げて探し直す。最大(5km)なら設定画面で条件を変えてもらう。
  const seeMore = nextReachMinutes ? () => setMinutesOverride(nextReachMinutes) : openSettings;
  const seeMoreLabel = nextReachMinutes ? "もっとお店を見てみよう" : "条件を変える";

  // プロフィールタブは検索の状態に関係なく出す(距離を変えて探し直している間も編集を続けられるように)。
  if (tab === "profile") {
    return (
      <Furi>
        <div className={FRAME_CLASS}>
          <SettingsPanel
            onShowTutorial={() => {
              setShowTutorial(true);
            }}
            onSearch={() => setTab("swipe")}
          />
          <BottomTabBar tab={tab} favCount={favorites.length} onChange={setTab} />
        </div>
      </Furi>
    );
  }

  const tabBar = <BottomTabBar tab={tab} favCount={favorites.length} onChange={setTab} />;

  // 食べたいリストは検索の状態に関係なく出す(お店が0件・検索に失敗したときも閉じ込められないように)。
  if (tab === "fav") {
    return (
      <Furi>
        <div className={FRAME_CLASS}>
          <FavListTab
            initialView={openListFirst ? "mine" : "history"}
            favorites={favorites}
            favoritesLoaded={favoritesLoaded}
            stores={search.stores}
            coords={searchCoords}
            likeHistory={likeHistory}
            onRemove={removeFavorite}
            onToggleFavorite={toggleFavorite}
            onAddMany={(placeIds) => placeIds.forEach((placeId) => addFavorite(placeId))}
          />
          {tabBar}
        </div>
      </Furi>
    );
  }

  if (tab === "grill") {
    return (
      <Furi>
        <div className={FRAME_CLASS}>
          <GrillTab
            chat={grillChat}
            onChatChange={setGrillChat}
            coords={searchCoords}
            reach={reach}
            onDeck={(conditions, stores, deckReach) => {
              setGrill({ id: newDeckId(), conditions, quickPick: null, stores, reach: deckReach });
              setTab("swipe");
            }}
          />
          {tabBar}
        </div>
      </Furi>
    );
  }

  const leaveGrill = () => {
    setGrill(null);
    setQuickError(null);
  };
  const quickPick = grill?.quickPick ? QUICK_PICKS[grill.quickPick] : null;

  // 上のボタン(モーニングなど)を押した: その条件で、いつもと同じ半径で探す。
  /** fresh: 覚えている結果を使わずに探し直す(「もう一度探す」) */
  async function startQuickPick(id: QuickPickId, fresh = false) {
    if (!searchCoords || quickLoading) return;
    setQuickLoading(id);
    setQuickError(null);
    try {
      const data = await fetchQuickPickStores(searchCoords, id, reach, fresh, kids);
      setGrill({
        id: newDeckId(),
        conditions: null,
        quickPick: id,
        stores: data.stores,
        reach: data.reach,
        emptyMessage: data.emptyMessage,
      });
    } catch {
      setQuickError("お店を探せませんでした。もう一度お試しください。");
    } finally {
      setQuickLoading(null);
    }
  }

  // Grill me・上のボタンの条件のまま、1段階広い範囲で探し直す。
  async function widenGrill() {
    if (!grill || !grillNextReach || !searchCoords || grillWidening) return;
    setGrillWidening(true);
    setGrillWidenError(false);
    try {
      const data = grill.quickPick
        ? await fetchQuickPickStores(searchCoords, grill.quickPick, grillNextReach, false, kids)
        : await fetchGrillStores(searchCoords, grill.conditions!, grillNextReach);
      setGrill({
        ...grill,
        id: newDeckId(),
        widened: true,
        stores: data.stores,
        reach: data.reach,
        emptyMessage:
          "emptyMessage" in data ? (data.emptyMessage as string | undefined) : undefined,
      });
    } catch {
      setGrillWidenError(true);
    } finally {
      setGrillWidening(false);
    }
  }
  const widenGrillLabel = grillWidening
    ? "お店を探しています…"
    : grillNextReach
      ? `範囲を広げて探す（${reachLabel(grillNextReach)}）`
      : "";

  // 現在地の画面を飛ばして来た(投票ページから戻った)ときに、スワイプを開いたがまだ現在地がない
  if (locationStatus !== "granted") {
    return <LocationPermission status={locationStatus} onRequest={request} footer={tabBar} />;
  }

  // 地元で地域が分からなかった(通信が不安定・国土地理院が答えない、海の上など)。
  // お店がないわけではないので、範囲を広げる案内ではなく、もう一度探すボタンを出す
  if (grill && grill.stores.length === 0 && grill.emptyMessage && grill.quickPick) {
    const pickId = grill.quickPick;
    return (
      <CenteredMessage
        footer={tabBar}
        title={grill.emptyMessage}
        body={quickError ?? "通信が不安定かもしれません。少し待ってから、もう一度押してください。"}
        actionLabel={quickLoading ? "探しています…" : "もう一度探す"}
        onAction={() => void startQuickPick(pickId, true)}
        secondaryLabel={w("いつものスワイプに戻る")}
        onSecondary={leaveGrill}
      />
    );
  }

  if (grill && grill.stores.length === 0) {
    return (
      <CenteredMessage
        footer={tabBar}
        title={
          quickPick
            ? grill.emptyMessage
              ? grill.emptyMessage
              : quickPick.kind === "local"
                ? "この地域の名物の店が見つかりませんでした"
                : quickPick.kind === "chain"
                  ? "近くにチェーン店が見つかりませんでした"
                : `営業中の${quickPickStoresNoun(quickPick)}が見つかりませんでした`
            : "気分に合う営業中のお店が見つかりませんでした"
        }
        body={
          grillWidenError
            ? "お店を探せませんでした。もう一度お試しください。"
            : grillNextReach
              ? `${reachLabel(grill.reach)}で行ける範囲にはありませんでした。範囲を広げて探してみてください。`
              : quickPick
                ? w(`${closedHoursReason(deckBuiltAt) ?? ""}${reachLabel(grill.reach)}以内で探しました。時間をおくか、いつものスワイプで探してみてください。`)
                : w("いちばん広い範囲まで探しました。気分を変えるか、いつものスワイプで探してみてください。")
        }
        actionLabel={
          grillNextReach
            ? widenGrillLabel
            : quickPick
              ? w("いつものスワイプに戻る")
              : w("Grill me で探し直す")
        }
        onAction={grillNextReach ? widenGrill : quickPick ? leaveGrill : () => setTab("grill")}
        secondaryLabel={
          grillNextReach
            ? quickPick
              ? w("いつものスワイプに戻る")
              : w("Grill me で探し直す")
            : quickPick
              ? undefined
              : w("いつものスワイプに戻る")
        }
        onSecondary={
          grillNextReach
            ? quickPick
              ? leaveGrill
              : () => setTab("grill")
            : quickPick
              ? undefined
              : leaveGrill
        }
      />
    );
  }

  if (!grill && search.status === "error") {
    return (
      <CenteredMessage
        footer={tabBar}
        title={(kids && kidsSearch.failureMessage) || "読み込めませんでした"}
        actionLabel={kids ? "もう一度さがす" : "再試行"}
        onAction={search.retry}
        secondaryLabel="条件を変える"
        onSecondary={openSettings}
      />
    );
  }

  if (!grill && search.status !== "success") {
    return (
      <CenteredMessage
        title={kids ? "子ども向きのお店を選んでいます…" : "お店を探しています…"}
        footer={tabBar}
      />
    );
  }

  // 選んだ時間で行ける範囲に、営業中の店が1件もなかった(自動では広げない)。
  // お昼休み・夜遅くなど、開いている店が少ない時間ならその理由も出す
  if (!grill && search.stores.length === 0) {
    const reason = closedHoursReason(deckBuiltAt);
    return (
      <CenteredMessage
        footer={tabBar}
        title={
          kids
            ? `${reachLabel(reach)}で行ける範囲に、子ども向きのお店が見つかりませんでした`
            : `${reachLabel(reach)}で行ける範囲に、今開いているお店が見つかりませんでした`
        }
        body={
          (reason ? `${reason}` : "") +
          (nextReachMinutes
            ? `${nextReachMinutes}分に延ばすと、見つかるかもしれません。`
            : "移動手段を変えると、見つかるかもしれません。")
        }
        actionLabel={seeMoreLabel}
        onAction={seeMore}
      />
    );
  }

  // 条件に合う店が1件もない(全部スワイプ済み・予算外)なら、そのまま「以上です」へ。
  if (phase === "lap1" && lap1List.length === 0) {
    setPhase("done");
  }

  // ST-5: 1周目を出し切ったら、1回だけパスされた店で2周目の山を作る。
  // 山が0件なら確認を出さずそのまま「以上です」。
  if (phase === "lap1" && lap1List.length > 0 && idx >= lap1List.length) {
    // パスしたあとに(別の回などで)いいねした店は、もう「食べたい」にあるので出さない。
    const liked = favoriteIdsNow();
    const pile = lap1List.filter((s) => getPassCount(s.placeId) === 1 && !liked.has(s.placeId));
    setLap2List(pile);
    setIdx(0);
    setPhase(pile.length === 0 ? "done" : "confirm");
  }
  if (phase === "lap2" && idx >= lap2List.length) {
    setIdx(0);
    setPhase("done");
  }

  function markSwiped(placeId: string) {
    setSwiped((prev) => new Set(prev).add(placeId));
  }

  function handlePass(placeId: string) {
    recordPass(placeId);
    markSwiped(placeId);
  }

  // 右スワイプは「食べたい」(いいね履歴)に入るだけ。「自分」へは見比べてから自分で入れる。
  function handleLike(placeId: string) {
    recordLike(placeId);
    markSwiped(placeId);
  }

  return (
    <Furi>
      <div className={FRAME_CLASS}>
        <>
          <Header
            locationStatus={locationStatus}
            reach={grill ? grill.reach : reach}
            maxPriceTier={maxPriceTier}
            onOpenConditions={() => setConditionsOpen(true)}
          />
          <QuickPickBar
            // シニアモードは、モーニング・ランチ・カフェ・地元だけにする(選ぶボタンを減らす)。
            // こどもモードは、デート・飲みを出さない
            ids={quickPicksForMode(account.settings.displayMode, account.settings.quickPicks)}
            activeId={grill?.quickPick ?? null}
            loadingId={quickLoading}
            onPick={startQuickPick}
            onClear={leaveGrill}
            error={quickError}
          />
          {/* 飲みを車の範囲で探しているときだけ、飲酒運転にならないよう一言出す */}
          {grill?.quickPick === "drinking" && grill.reach.mode === "car" && (
            <p
              role="note"
              className="mx-5 mt-1 shrink-0 rounded-[14px] bg-tab-active px-4 py-2 text-xs font-bold leading-relaxed text-text-primary"
            >
              🚗
              車で行ける範囲で探しています。運転する人はお酒を飲まないでください（帰りは運転代行・タクシーなどを）。
            </p>
          )}
          {grill?.conditions && (
            <div className="mx-5 mt-1 flex shrink-0 items-center gap-2 rounded-full bg-text-primary py-1 pl-4 pr-1 text-xs font-bold text-white">
              <span aria-hidden>💬</span>
              <span className="min-w-0 flex-1 truncate">
                {w("Grill me: ")}
                {grill.conditions.moods.join("・") || "おまかせ"}
              </span>
              <button
                type="button"
                onClick={leaveGrill}
                aria-label={w("Grill me をやめて、いつものスワイプに戻る")}
                className="flex h-8 items-center rounded-full bg-white/15 px-3"
              >
                ✕ やめる
              </button>
            </div>
          )}
  
          {phase === "confirm" ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 px-8 text-center">
              <h2 className="text-lg font-bold text-text-primary">もう一度見ますか？</h2>
              <p className="text-sm text-text-secondary">
                {w(`さっきパスした${lap2List.length}件を、もう一度だけ出します。`)}
              </p>
              <div className="mt-4 flex w-full max-w-[260px] flex-col gap-3">
                <button
                  type="button"
                  onClick={() => setPhase("lap2")}
                  className="h-12 rounded-full bg-accent text-sm font-bold text-text-primary"
                >
                  見る
                </button>
                <button
                  type="button"
                  onClick={() => setPhase("done")}
                  className="h-12 rounded-full border border-card-border text-sm font-bold text-text-primary"
                >
                  見ない
                </button>
              </div>
            </div>
          ) : phase === "done" ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 px-8 text-center">
              <h2 className="text-lg font-bold text-text-primary">
                {quickPick
                  ? `近くの${quickPickStoresNoun(quickPick)}は以上です`
                  : grill
                    ? "気分に合う近くの店は以上です"
                    : "条件に合う近くの店は以上です"}
              </h2>
              <p className="text-sm text-text-secondary">
                {grill
                  ? grillWidenError
                    ? "お店を探せませんでした。もう一度お試しください。"
                    : grillNextReach
                      ? quickPick
                        ? `${reachLabel(grillNextReach)}まで広げて、ほかのお店も見てみよう`
                        : `${reachLabel(grillNextReach)}まで広げるか、別の気分で探してみよう`
                      : quickPick
                        ? w("いつものスワイプでほかのお店も見てみよう")
                        : w("別の気分で探すか、いつものスワイプでほかのお店も見てみよう")
                  : nextReachMinutes
                    ? `${reachLabel({ ...reach, minutes: nextReachMinutes })}まで広げて、ほかのお店も見てみよう`
                    : "いちばん広い範囲まで探しました。移動手段や予算を変えると、ほかのお店も見つかるかもしれません"}
              </p>
              <div className="mt-4 flex w-full max-w-[260px] flex-col gap-3">
                {grill && grillNextReach && (
                  <button
                    type="button"
                    onClick={widenGrill}
                    disabled={grillWidening}
                    className="h-12 rounded-full bg-accent text-sm font-bold text-text-primary disabled:opacity-60"
                  >
                    {widenGrillLabel}
                  </button>
                )}
                {!quickPick && (
                  <button
                    type="button"
                    onClick={grill ? () => setTab("grill") : seeMore}
                    className="h-12 rounded-full bg-accent text-sm font-bold text-text-primary"
                  >
                    {grill ? w("Grill me で別の気分を探す") : seeMoreLabel}
                  </button>
                )}
                {grill && (
                  <button
                    type="button"
                    onClick={leaveGrill}
                    className="h-12 rounded-full border border-card-border text-sm font-bold text-text-primary"
                  >
                    {w("いつものスワイプに戻る")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTab("fav")}
                  className="h-12 rounded-full border border-card-border text-sm font-bold text-text-primary"
                >
                  食べたいリストを見る
                </button>
              </div>
            </div>
          ) : (
            <SwipeTab
              stores={currentList}
              idx={idx}
              isRelapse={phase === "lap2"}
              onAdvance={() => setIdx((i) => i + 1)}
              onLike={handleLike}
              onPass={handlePass}
              oneLinersFor={oneLinersFor}
            />
          )}
        </>
  
        {tabBar}
  
        {conditionsOpen && tab === "swipe" && (
          <ConditionsSheet minutesValue={reach.minutes} onClose={() => setConditionsOpen(false)} />
        )}
      </div>
    </Furi>
  );
}
