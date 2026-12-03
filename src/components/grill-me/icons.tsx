/**
 * Grill me で使うアイコン(線幅 1.6 のインライン SVG)。色は文字色(currentColor)に合わせる。
 * どれも飾りなので読み上げない(意味はボタンの文字や aria-label で伝える)。
 */
interface IconProps {
  size?: number;
  className?: string;
}

function Svg({ size = 24, className, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      aria-hidden
      // 文字・ボタンの大きさの設定に合わせて伸びるように rem で指定する(16px = 1rem)
      style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

/** 指で押す(選択肢で答える) */
export function TapIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10" />
      <path d="M12 9.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M15 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-4.6-2.2L4 15.6a1.6 1.6 0 0 1 2.4-2.1L9 15" />
      <path d="M5 4.5 3.5 3M8.5 2.5V1M12 4.5 13.5 3" />
    </Svg>
  );
}

/** ペン(自分の言葉で答える) */
export function PenIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M15.5 4.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
      <path d="M13.5 6.5l3 3" />
      <path d="M13 20h7" />
    </Svg>
  );
}

/** 右向きの山かっこ(›) */
export function ChevronRightIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m9 6 6 6-6 6" />
    </Svg>
  );
}

/** 上向きの矢印(送信) */
export function ArrowUpIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 19V5" />
      <path d="m6 11 6-6 6 6" />
    </Svg>
  );
}

/** 左向きの矢印(戻る) */
export function ArrowLeftIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M19 12H5" />
      <path d="m11 6-6 6 6 6" />
    </Svg>
  );
}
