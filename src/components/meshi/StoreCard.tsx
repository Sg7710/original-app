"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { Store } from "@/types/store";
import {
  clockText,
  PRICE_TIER_COLORS,
  PRICE_UNKNOWN_COLOR,
  travelLabel,
  travelText,
} from "@/lib/meshi/derived";
import { useAccount } from "@/hooks/useAccount";
import { useTravelMinutes } from "@/hooks/useTravelTime";
import { cardSpeech } from "@/lib/meshi/card-speech";
import { useSeniorMode } from "@/hooks/useDisplayMode";
import { plainPrice } from "@/lib/meshi/display";
import { MAX_GOOD_TAGS } from "@/lib/meshi/store-tags";
import { TravelTime } from "./TravelTime";
import { openStatus, type OpenStatus } from "@/lib/meshi/open-status";
import { Furi, NoFuri } from "@/components/Furi";
import { usePhotoFilter } from "@/components/PhotoColorFilter";

const OPEN_STATUS_TEXT: Record<OpenStatus, string> = {
  open: "営業中",
  closing: "まもなく閉店",
  soon: "まもなく開店",
  unknown: "営業時間不明",
  closed: "営業時間外",
};

/** 写真の左下に出す「まもなく開店 17:30」「まもなく閉店 21:00」。それ以外は出さない。 */
function timeBadge(store: Store, status: OpenStatus): { text: string; className: string } | null {
  if (status === "soon" && store.opensAt) {
    return {
      text: `まもなく開店 ${clockText(store.opensAt)}`,
      className: "bg-accent text-text-primary",
    };
  }
  if (status === "closing" && store.closesAt) {
    return {
      text: `まもなく閉店 ${clockText(store.closesAt)}`,
      className: "bg-[#E8663D] text-white",
    };
  }
  return null;
}

export interface StoreCardHandle {
  commit: (direction: "like" | "pass") => void;
}

interface StoreCardProps {
  store: Store;
  position: number;
  isRelapse?: boolean;
  onCommit?: (direction: "like" | "pass") => void;
  onAdvance?: () => void;
  /** false: 時間の代わりに営業状況を出す(投票ページなど、見る人の現在地を使わないとき) */
  showTravelTime?: boolean;
  /** 写真をめくったとき(使い方の練習で「タップしてみよう」を見届けるため) */
  onPhotoFlip?: () => void;
  /** ひとことタグ(@/lib/meshi/store-tags の displayTags)。ないときは store.tags だけ出す */
  oneLiners?: { good: string[]; caution: string | null };
}

/** これだけ横に動かしたら確定(カード幅の28%、ただし最大110px)。 */
const SWIPE_THRESHOLD_MAX = 110; // px
const SWIPE_THRESHOLD_RATIO = 0.28;
const VELOCITY_THRESHOLD = 0.45; // px/ms — a fast short flick commits even under the distance threshold
const HISTORY_SIZE = 6; // velocity is averaged over the last N move samples, not just the last 2 (jitter-prone)
/** 離す直前のこの時間の動きだけで「はじいたか」を決める。 */
const VELOCITY_WINDOW_MS = 100;
/** 横に1px動かすごとに何度回すか(つかんだのが上半分なら+、下半分なら-)。 */
const ROTATE_PER_PX = 0.075;
const MAX_ROTATE = 22; // deg
/** 画面の外へ飛んでいく時間と、確定しなかったときにバネで戻る時間。 */
const FLY_MS = 320;
const SNAP_BACK_MS = 480;
const TAP_SLOP = 8; // px — a press that moves less than this is a tap (flip photo), not a drag
/** 写真は1枚ごとにGoogleの料金がかかるので、めくれるのは5枚まで・めくったときに1枚ずつ取る。 */
export const MAX_PHOTOS = 5;
/**
 * 写真はこの割合までなら端を切って大きく出す(ぼかしのすき間を小さくするため)。
 * それ以上切れる写真は切るのをここで止め、残りのすき間を同じ写真のぼかしで埋める。
 */
const MAX_CROP = 0.12;
/** 写真のふちをぼかしになじませる幅(px)。くっきりした境目を出さないため。 */
const EDGE_FADE_PX = 28;
/** 外枠(価格帯の色)の太さ。 */
const FRAME_PX = 4;
/** 価格が分からない店の枠。白文字だと灰色の上で読みにくいので文字は濃い色にする。 */
const PRICE_UNKNOWN_FRAME = { bg: PRICE_UNKNOWN_COLOR, fg: "#1A1813" };

interface PhotoBox {
  left: number;
  top: number;
  width: number;
  height: number;
  /** 写真が枠より小さく、上下(または左右)にぼかしのすき間があるか */
  gapY: boolean;
  gapX: boolean;
}

/** 枠(areaW×areaH)の中に、縦横比 aspect の写真をどの大きさ・位置で置くか。 */
function fitPhoto(aspect: number, areaW: number, areaH: number): PhotoBox {
  const cover = Math.max(areaW / aspect, areaH); // 枠いっぱい(はみ出た分は切れる)のときの写真の高さ
  const contain = Math.min(areaW / aspect, areaH); // 全体が入る(すき間ができる)ときの写真の高さ
  const height = Math.min(cover, contain / (1 - MAX_CROP));
  const width = height * aspect;
  return {
    left: (areaW - width) / 2,
    top: (areaH - height) / 2,
    width,
    height,
    gapY: height < areaH - 1,
    gapX: width < areaW - 1,
  };
}

function edgeFadeMask(box: PhotoBox): string | undefined {
  const fade = (dir: string) =>
    `linear-gradient(${dir}, transparent, #000 ${EDGE_FADE_PX}px, #000 calc(100% - ${EDGE_FADE_PX}px), transparent)`;
  if (box.gapY && box.gapX) return `${fade("to bottom")}, ${fade("to right")}`;
  if (box.gapY) return fade("to bottom");
  if (box.gapX) return fade("to right");
  return undefined;
}

export const StoreCard = forwardRef<StoreCardHandle, StoreCardProps>(function StoreCard(
  {
    store,
    position,
    isRelapse = false,
    onCommit,
    onAdvance,
    showTravelTime = true,
    onPhotoFlip,
    oneLiners,
  },
  ref,
) {
  const senior = useSeniorMode();
  // 見えにくい方モードの写真の色補正(料理写真の <img> だけにかける。出典・スタンプにはかけない)
  const photoFilter = usePhotoFilter();
  const [flying, setFlying] = useState<"like" | "pass" | null>(null);
  // ドラッグ中の位置は React の状態に入れず、カードの見た目を直接動かす(指に遅れず付いてくるように)。
  // grab = つかんだのがカードの上半分なら 1、下半分なら -1(回る向きが変わる)。
  const startRef = useRef<{ x: number; y: number; grab: 1 | -1 } | null>(null);
  const posRef = useRef({ dx: 0, dy: 0 });
  const historyRef = useRef<{ x: number; y: number; t: number }[]>([]);
  const frameRef = useRef<number | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const likeStampRef = useRef<HTMLDivElement>(null);
  const passStampRef = useRef<HTMLDivElement>(null);
  const photoAreaRef = useRef<HTMLDivElement>(null);

  const photos = store.photos.slice(0, MAX_PHOTOS);
  // wanted = 見たい写真、shown = 読み込みが終わって表示中の写真。
  // 読み込み中は前の写真を出したまま、くるくるを重ねる(真っ白にならないように)。
  const [wantedPhoto, setWantedPhoto] = useState(0);
  const [shownPhoto, setShownPhoto] = useState(0);
  const loadingPhoto = wantedPhoto !== shownPhoto;
  const shown = photos[shownPhoto] ?? {
    url: store.photoUrl,
    attribution: store.photoAttribution,
  };

  // 写真の縦横比(幅÷高さ)と枠の大きさ。両方わかってから写真の置き方を決める(fitPhoto)。
  const [photoAspect, setPhotoAspect] = useState<number | null>(null);
  const [areaSize, setAreaSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const area = photoAreaRef.current;
    if (!area) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setAreaSize({ w: width, h: height });
    });
    observer.observe(area);
    return () => observer.disconnect();
  }, []);
  const photoBox = photoAspect && areaSize ? fitPhoto(photoAspect, areaSize.w, areaSize.h) : null;
  const hasGap = !!photoBox && (photoBox.gapX || photoBox.gapY);
  const mask = photoBox ? edgeFadeMask(photoBox) : undefined;

  const isTop = position === 0;
  // 営業状況はカードが出た時刻で決める(スワイプする間くらいでは変わらないので十分)
  const [shownAt] = useState(() => Date.now());
  const status = openStatus(store, shownAt);
  const badge = timeBadge(store, status);
  // ボタンで付いたタグ(地元の名物・チェーン店名)を先に、ひとことタグをそのあとに
  const goodTags = [...new Set([...(store.tags ?? []), ...(oneLiners?.good ?? [])])].slice(
    0,
    MAX_GOOD_TAGS,
  );
  // スマホの読み上げ機能(VoiceOver・TalkBack)で読む文。カードに表示しているのと同じ移動時間を使う
  const { travelMode } = useAccount().settings;
  const routedMinutes = useTravelMinutes(store.placeId, travelMode);
  const speech = cardSpeech({
    name: store.name,
    genre: store.genre,
    travel: showTravelTime
      ? typeof routedMinutes === "number"
        ? travelLabel(routedMinutes, travelMode)
        : travelText(store.walkMinutes, travelMode)
      : null,
    statusText: showTravelTime ? null : OPEN_STATUS_TEXT[status],
    price: store.price,
    badge: badge?.text ?? null,
    tags: [...(store.highlight ? [store.highlight] : []), ...goodTags],
    caution: oneLiners?.caution ?? null,
  });

  // Keyboard users tab/focus onto whichever card is currently on top; when a
  // card becomes the top card (after the previous one is swiped away), move
  // focus to it so arrow-key swiping keeps working without re-tabbing.
  useEffect(() => {
    // preventScroll: 背面カードが下にはみ出している分、枠がスクロールしてカードが上にずれるのを防ぐ。
    if (isTop) cardRef.current?.focus({ preventScroll: true });
  }, [isTop]);

  // iPhone の Safari は、下へ引っ張る指の動きを自分の動き(アドレスバーを出す・ページを引っ張る)に
  // 使おうとして、カードのドラッグを途中で中止させる(pointercancel)。touch-action だけでは
  // 止まらないので、ドラッグ中はカードの上の touchmove を止めて、Safari に渡さない。
  // (React の onTouchMove は止められない設定なので、自分で登録する)
  useEffect(() => {
    const el = cardRef.current;
    if (!el || !isTop) return;
    function blockBrowserGesture(e: TouchEvent) {
      if (startRef.current) e.preventDefault();
    }
    el.addEventListener("touchmove", blockBrowserGesture, { passive: false });
    return () => el.removeEventListener("touchmove", blockBrowserGesture);
  }, [isTop]);

  function reduceMotion(): boolean {
    return (
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function threshold(): number {
    const width = cardRef.current?.offsetWidth ?? 340;
    return Math.min(SWIPE_THRESHOLD_MAX, width * SWIPE_THRESHOLD_RATIO);
  }

  function rotationFor(dx: number): number {
    const grab = startRef.current?.grab ?? 1;
    return Math.max(-MAX_ROTATE, Math.min(MAX_ROTATE, dx * ROTATE_PER_PX * grab));
  }

  /** カードを (dx, dy) に動かし、スタンプの濃さと、後ろのカードがせり出す量もそろえる。 */
  function paint(dx: number, dy: number, rotate: number) {
    const el = cardRef.current;
    if (!el) return;
    el.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${rotate}deg)`;
    const t = threshold();
    if (likeStampRef.current)
      likeStampRef.current.style.opacity = String(Math.min(Math.max(dx / t, 0), 1));
    if (passStampRef.current)
      passStampRef.current.style.opacity = String(Math.min(Math.max(-dx / t, 0), 1));
    // 後ろのカードは CSS 変数 --swipe(0〜1)で少しずつ大きく・手前に出てくる
    el.parentElement?.style.setProperty("--swipe", String(Math.min(Math.abs(dx) / t, 1)));
  }

  function commit(direction: "like" | "pass", velocity?: { x: number; y: number }) {
    if (flying) return;
    const el = cardRef.current;
    setFlying(direction);
    onCommit?.(direction);
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(8);

    // 投げた向きのまま画面の外へ。勢いがあればその傾き、なければ指を動かした傾きで飛ばす。
    const { dx, dy } = posRef.current;
    const sign = direction === "like" ? 1 : -1;
    const targetX = sign * (window.innerWidth + (el?.offsetWidth ?? 400));
    const slope =
      velocity && Math.abs(velocity.x) > 0.1 ? velocity.y / velocity.x : dx !== 0 ? dy / dx : -0.12;
    const targetY = dy + (targetX - dx) * Math.max(-0.9, Math.min(0.9, slope));
    const instant = reduceMotion();
    if (el)
      el.style.transition = instant ? "none" : `transform ${FLY_MS}ms cubic-bezier(.2,.75,.35,1)`;
    paint(targetX, targetY, sign * MAX_ROTATE * (startRef.current?.grab ?? 1));
    startRef.current = null;
    // prefers-reduced-motion: 見た目の動きもなくし、次のカードへの切り替えも待たせない(8.2)。
    window.setTimeout(
      () => {
        onAdvance?.();
        // 次のカードが一番上になってから、後ろのカードのせり出しを元に戻す
        requestAnimationFrame(() =>
          requestAnimationFrame(() => el?.parentElement?.style.setProperty("--swipe", "0")),
        );
      },
      instant ? 0 : FLY_MS - 40,
    );
  }

  useImperativeHandle(ref, () => ({ commit: (direction) => commit(direction) }));

  function snapBack() {
    const el = cardRef.current;
    posRef.current = { dx: 0, dy: 0 };
    if (el) {
      el.style.transition = reduceMotion()
        ? "none"
        : `transform ${SNAP_BACK_MS}ms cubic-bezier(.175,.885,.32,1.275)`;
    }
    paint(0, 0, 0);
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!isTop || flying) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // 指を追いかけられなくても、ドラッグ自体は続けられる
    }
    const rect = e.currentTarget.getBoundingClientRect();
    startRef.current = {
      x: e.clientX,
      y: e.clientY,
      grab: e.clientY - rect.top < rect.height / 2 ? 1 : -1,
    };
    posRef.current = { dx: 0, dy: 0 };
    historyRef.current = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }];
    e.currentTarget.style.transition = "none";
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!isTop || !startRef.current || flying) return;
    // シニアモードは指で払っても動かさない(うっかり選ばないように。下のボタンで選ぶ)
    if (senior) return;
    // 縦も横も指と同じだけ動かす(1対1)
    posRef.current = { dx: e.clientX - startRef.current.x, dy: e.clientY - startRef.current.y };
    const history = historyRef.current;
    history.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    if (history.length > HISTORY_SIZE) history.shift();
    // 画面の書き換え1回分に1回だけ動かす(動きが多くても重くならない)
    if (frameRef.current === null) {
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = null;
        const { dx, dy } = posRef.current;
        paint(dx, dy, rotationFor(dx));
      });
    }
  }

  /** 離す直前(VELOCITY_WINDOW_MS)の動きだけで勢いを測る。止めてから離したら勢いは0。 */
  function releaseVelocity(releaseAt: number): { x: number; y: number } {
    const recent = historyRef.current.filter((h) => releaseAt - h.t <= VELOCITY_WINDOW_MS);
    if (recent.length < 2) return { x: 0, y: 0 };
    const first = recent[0];
    const last = recent[recent.length - 1];
    const dt = Math.max(last.t - first.t, 1);
    return { x: (last.x - first.x) / dt, y: (last.y - first.y) / dt };
  }

  function flipPhoto(step: 1 | -1) {
    setWantedPhoto((i) => Math.min(Math.max(i + step, 0), photos.length - 1));
    onPhotoFlip?.();
  }

  /** 写真の右半分をタップで次、左半分で前の写真。 */
  function handleTap(clientX: number, clientY: number) {
    const rect = photoAreaRef.current?.getBoundingClientRect();
    if (!rect || clientY < rect.top || clientY > rect.bottom) return;
    flipPhoto(clientX - rect.left > rect.width / 2 ? 1 : -1);
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!isTop || !startRef.current || flying) return;
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    const start = startRef.current;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < TAP_SLOP) {
      startRef.current = null;
      snapBack();
      if (e.type === "pointerup") handleTap(e.clientX, e.clientY);
      return;
    }
    // シニアモードは指で払っても選ばない(タップで写真を切り替えるだけ)
    if (senior) {
      startRef.current = null;
      snapBack();
      return;
    }
    const { dx } = posRef.current;
    const v = releaseVelocity(e.timeStamp);
    const passedDistance = Math.abs(dx) > threshold();
    // 素早くはじいたら、距離が短くても確定(はじいた向きと動かした向きが同じときだけ)
    const flicked = Math.abs(v.x) > VELOCITY_THRESHOLD && Math.sign(v.x) === Math.sign(dx || v.x);
    if (passedDistance || flicked) {
      commit((flicked ? v.x : dx) > 0 ? "like" : "pass", v);
    } else {
      startRef.current = null;
      snapBack();
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (!isTop || flying) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      commit("like");
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      commit("pass");
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      flipPhoto(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      flipPhoto(-1);
    }
  }

  // 一番上のカードの位置は paint() が直接動かすので、ここでは決めない。
  // すぐ後ろのカードは、上のカードをドラッグするほど(--swipe)大きく・手前に出てくる。
  const backTransform =
    position === 1
      ? "translateY(calc(14px * (1 - var(--swipe, 0)))) scale(calc(0.96 + 0.04 * var(--swipe, 0)))"
      : `translateY(${14 * position}px) scale(${1 - 0.04 * position})`;

  const frame = store.priceTier ? PRICE_TIER_COLORS[store.priceTier] : PRICE_UNKNOWN_FRAME;

  return (
    <Furi>
    <div
      ref={cardRef}
      className="absolute inset-0 flex touch-none select-none flex-col overflow-hidden rounded-[24px] shadow-card [-webkit-touch-callout:none]"
      style={{
        backgroundColor: frame.bg,
        padding: `0 ${FRAME_PX}px ${FRAME_PX}px`,
        ...(isTop
          ? { touchAction: "none", willChange: "transform" }
          : { transform: backTransform, transition: "transform .2s ease-out" }),
        opacity: position === 2 ? 0.6 : 1,
        zIndex: 10 - position,
      }}
      tabIndex={isTop ? 0 : -1}
      role="group"
      aria-roledescription="お店のカード"
      // 店名・ジャンル・距離・値段・タグの順に読み、キーボードの操作の説明は最後に
      aria-label={`${speech}右矢印キーで食べたいに追加、左矢印キーで${senior ? "見送る" : "パス"}${photos.length > 1 ? `、上下の矢印キーで写真を切り替え(${shownPhoto + 1}/${photos.length}枚目)` : ""}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
    >
      {/* ヘッダー帯: ジャンル(+再登場)。色は外枠と同じ(価格帯の色) */}
      {/* 文字を大きくする設定でも、小さい画面で写真が消えないように高さは44pxまで */}
      <div
        className="flex h-[min(2.5rem,44px)] shrink-0 items-center gap-2 px-2"
        style={{ color: frame.fg }}
      >
        {/* 見えにくい方モードでは、帯の色(値段の高さ)の上で 7:1 に届かないので、白い札を敷く */}
        <span className="lv-plate-light lv-pad truncate text-[0.9375rem] font-bold">
          <NoFuri>{store.genre}</NoFuri>
        </span>
        {store.highlight && (
          <span className="shrink-0 rounded-full bg-white/90 lv-plate-light px-2 py-0.5 text-xs font-bold text-text-primary">
            {store.highlight}
          </span>
        )}
        {isRelapse && (
          <span className="shrink-0 rounded-full bg-white/90 lv-plate-light px-2 py-0.5 text-xs font-bold text-text-primary">
            再登場
          </span>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[18px] bg-white">
        {/* 文字を大きくしても写真が消えないように、最低でもカードの3割は写真にする。
            文字を大きくする設定(大・特大)では4割にして、入りきらないときは特徴のタグを出さない(店名と値段は切らない) */}
        <div
          ref={photoAreaRef}
          className="relative min-h-[30%] flex-1 overflow-hidden bg-tab-active [html[data-text-size]_&]:min-h-[40%]"
        >
          {hasGap && (
            // すき間を埋めるぼかし。強めにぼかして暗くし、モザイクっぽさを消す。
            // 同じURLなので写真をもう一度取ることはない(追加料金なし)。
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={shown.url}
              alt=""
              aria-hidden="true"
              className="lv-hide absolute inset-0 h-full w-full scale-125 object-cover blur-3xl brightness-[0.8] saturate-[0.85]"
              draggable={false}
            />
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={shown.url}
            alt={store.name}
            className={
              photoBox
                ? "absolute max-w-none object-cover"
                : "absolute inset-0 h-full w-full object-cover"
            }
            style={
              photoBox
                ? {
                    filter: photoFilter,
                    left: photoBox.left,
                    top: photoBox.top,
                    width: photoBox.width,
                    height: photoBox.height,
                    maskImage: mask,
                    WebkitMaskImage: mask,
                    maskComposite: "intersect",
                    WebkitMaskComposite: "source-in",
                  }
                : { filter: photoFilter }
            }
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalWidth && img.naturalHeight) {
                setPhotoAspect(img.naturalWidth / img.naturalHeight);
              }
            }}
            draggable={false}
          />
          {loadingPhoto && (
            <>
              {/* 見えないところで次の写真を読み込み、終わったら差し替える */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={photos[wantedPhoto].url}
                src={photos[wantedPhoto].url}
                alt=""
                className="hidden"
                onLoad={() => setShownPhoto(wantedPhoto)}
                onError={() => setWantedPhoto(shownPhoto)}
              />
              <div className="lv-no-bg pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20">
                <span
                  role="status"
                  aria-label="写真を読み込み中"
                  className="h-9 w-9 animate-spin rounded-full border-4 border-white/40 border-t-white motion-reduce:animate-none"
                />
              </div>
            </>
          )}
          {/* 写真の下側: 開店時刻と撮影者名、その下に何枚目かのバー */}
          <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex flex-col gap-1.5">
            <div className="flex items-end justify-between gap-2">
              {badge ? (
                <span className={`rounded-[11px] px-2.5 py-1 text-xs font-bold ${badge.className}`}>
                  {badge.text}
                </span>
              ) : (
                <span />
              )}
              {/* 写真の出典は控えめに(見えにくい方モードでも札を敷かない)。Google のルールで、読める濃さは残す */}
              <span className="truncate text-xs text-white/80 [text-shadow:0_1px_2px_rgba(0,0,0,0.6)]">
                写真: <NoFuri>{shown.attribution}</NoFuri>
              </span>
            </div>
            {isTop && photos.length > 1 && (
              <div className="flex gap-1.5" aria-hidden="true">
                {photos.map((p, i) => (
                  <span
                    key={p.url}
                    className={`h-[5px] flex-1 rounded-full shadow-[0_0_3px_rgba(0,0,0,0.35)] ${
                      i === wantedPhoto ? "bg-white" : "bg-white/45"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
          {isTop && (
            <>
              <div
                ref={likeStampRef}
                className="lv-plate-light pointer-events-none absolute right-6 top-6 rounded-lg border-4 border-accent px-3 py-1 text-lg font-black text-accent opacity-0"
                style={{ transform: "rotate(-12deg)" }}
              >
                👍 食べたい
              </div>
              <div
                ref={passStampRef}
                className="lv-plate-light pointer-events-none absolute left-6 top-6 rounded-lg border-4 border-text-secondary px-3 py-1 text-lg font-black text-text-secondary opacity-0"
                style={{ transform: "rotate(12deg)" }}
              >
                {senior ? "❌ 見送る" : "❌ パス"}
              </div>
            </>
          )}
        </div>
        <div className="flex flex-col gap-1 px-5 py-[min(1rem,14px)] [html[data-text-size]_&]:min-h-0 [html[data-text-size]_&]:overflow-hidden [&>*]:shrink-0">
          {/* 店名は2行まで(長い店名・大きい文字で写真を押し出さないように)。文字を大きくする設定でも
              28px までにする(もともと大きい文字なので、それ以上は写真が小さくなりすぎる) */}
          <h2 className="name-wrap line-clamp-2 text-[min(1.625rem,28px)] font-black leading-tight text-text-primary">
            <NoFuri>{store.name}</NoFuri>
          </h2>
          {senior ? (
            // シニアモード: 記号を使わず、文章で読める書き方にする(「歩いて約5分・1,000〜2,000円」)
            // 「1,000〜2,000」と「円」が別の行に分かれないように、区切りごとに折り返さないかたまりにする。
            // 「・」は行の頭に来られない文字なので、前のかたまりの終わりに付ける(かたまりの頭に付けると、
            // どこでも折り返せなくなって、カードの右にはみ出す)
            <p className="text-sm text-text-secondary">
              {[
                showTravelTime ? <TravelTime key="time" store={store} /> : OPEN_STATUS_TEXT[status],
                store.price ? plainPrice(store.price) : null,
                store.closesAt ? `${clockText(store.closesAt)}まで営業` : null,
              ]
                .filter((part) => part !== null)
                .map((part, i, parts) => (
                  <span key={i} className="whitespace-nowrap">
                    {part}
                    {i < parts.length - 1 ? "・" : ""}
                  </span>
                ))}
            </p>
          ) : (
            // 文字を大きくする設定では「…」で切らずに、値段を次の行へ回す(値段の途中では切らない)
            <p className="truncate font-mono text-sm text-text-secondary [html[data-text-size]_&]:whitespace-normal">
              {showTravelTime ? <TravelTime store={store} /> : OPEN_STATUS_TEXT[status]}
              {store.price ? " " : ""}
              {store.price && <span className="whitespace-nowrap">/ {store.price}</span>}
            </p>
          )}
          <TagRow good={goodTags} caution={oneLiners?.caution ?? null} />
        </div>
      </div>
    </div>
    </Furi>
  );
});

/**
 * 店名の下のタグの行。良い特徴(最大3つ)と、注意タグ(「現金のみ」「行列あり」。1つまで、色を変える)。
 * 3つ並べて折り返してしまうときは、良い特徴を2つまでに減らす(画面に描いたあとで測る)。
 * 文字を大きくして写真の場所を残したとき、カードの下にはみ出す(途中で切れる)なら、行ごと見せない
 * (特徴は、お店の詳しい画面で見られる)。
 */
function TagRow({ good, caution }: { good: string[]; caution: string | null }) {
  const listRef = useRef<HTMLUListElement>(null);
  const key = `${good.join("|")}#${caution ?? ""}`;
  const [fit, setFit] = useState<{ key: string; limit: number }>({ key, limit: MAX_GOOD_TAGS });
  const limit = fit.key === key ? fit.limit : MAX_GOOD_TAGS;
  const [overflow, setOverflow] = useState(false);
  useLayoutEffect(() => {
    const list = listRef.current;
    const box = list?.parentElement;
    if (!list || !box) return;
    const check = () =>
      setOverflow(list.getBoundingClientRect().bottom > box.getBoundingClientRect().bottom + 0.5);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(box);
    return () => observer.disconnect();
  }, [key]);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || limit <= 2 || good.length <= 2) return;
    const tops = [...list.children].map((c) => (c as HTMLElement).offsetTop);
    if (tops.some((t) => t !== tops[0])) setFit({ key, limit: 2 });
  }, [key, limit, good.length]);
  if (good.length === 0 && !caution) return null;
  return (
    <Furi>
      <ul
        ref={listRef}
        className={`mt-1 flex flex-wrap gap-1.5 ${overflow ? "invisible" : ""}`}
        aria-label="お店の特徴"
      >
        {good.slice(0, limit).map((tag) => (
          <li
            key={tag}
            className="rounded-full bg-tab-active px-2.5 py-0.5 text-xs font-bold text-text-secondary"
          >
            {tag}
          </li>
        ))}
        {caution && (
          // 注意タグは、良い特徴とは色・アイコン(⚠)・枠線で見分ける(枠はカラーユニバーサルデザイン
          // 推奨配色セット ver.4 のオレンジ)
          <li className="flex items-center gap-1 rounded-full border-2 border-[#F6AA00] bg-[#FFF4DE] px-2.5 py-0.5 text-xs font-bold text-[#7A4A00]">
            <span aria-hidden="true">⚠</span>
            <span>
              <span className="sr-only">注意: </span>
              {caution}
            </span>
          </li>
        )}
      </ul>
    </Furi>
  );
}
