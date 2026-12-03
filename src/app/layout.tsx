import type { Metadata, Viewport } from "next";
import {
  Instrument_Serif,
  JetBrains_Mono,
  Zen_Kaku_Gothic_New,
  Zen_Old_Mincho,
} from "next/font/google";
import "./globals.css";
import { TEXT_SIZE_STORAGE_KEY } from "@/lib/meshi/display";

/**
 * 画面を描く前に、この端末で前に選んだ文字の大きさを当てる(アカウントの設定を読み終えるまでの一瞬、
 * 標準の大きさで表示されてから大きくなる、のを防ぐ)。読み終えたら DisplayPrefs が正しい値にそろえる。
 * ログイン前の画面(ログイン・新規登録・パスワード再設定)は標準のまま。
 */
const TEXT_SIZE_SCRIPT = `try{var p=location.pathname;if(!(p.indexOf("/login")===0||p.indexOf("/signup")===0||p.indexOf("/reset-password")===0)){var s=localStorage.getItem(${JSON.stringify(TEXT_SIZE_STORAGE_KEY)});if(s==="large"||s==="xlarge")document.documentElement.dataset.textSize=s}}catch(e){}`;

const zenKaku = Zen_Kaku_Gothic_New({
  variable: "--font-zen-kaku",
  subsets: ["latin"],
  weight: ["400", "700", "900"],
});

// Grill me のロゴ「Grill me」(英字だけ。正体と斜体)
const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

// Grill me の AI の吹き出し。文字の太さは 400 と 700 だけにそろえる(デジタル庁デザインシステム)
// 日本語の字形が多く重いので、最初の読み込みには含めない(使う画面で読み込む)
const zenOldMincho = Zen_Old_Mincho({
  variable: "--font-zen-old-mincho",
  subsets: ["latin"],
  weight: "400",
  preload: false,
});

const jetBrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "直観メシ",
  description: "写真を1枚ずつ見て、右スワイプで「食べたい」に溜める。",
};

// viewportFit: "cover" で画面の端まで使い、ノッチやホームバーの分は FRAME_CLASS の
// safe-area の余白でよける(iPhone)。2本指の拡大はそのまま使えるようにしておく。
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#fbfaf7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ja"
      // data-text-size は読み込みの最初のスクリプトで付けるので、サーバーの HTML と違ってよい
      suppressHydrationWarning
      className={`${zenKaku.variable} ${jetBrainsMono.variable} ${instrumentSerif.variable} ${zenOldMincho.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: TEXT_SIZE_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col items-center justify-center bg-outer font-sans">
        {children}
      </body>
    </html>
  );
}
