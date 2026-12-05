import { Furi } from "@/components/Furi";

/**
 * 見えにくい方モードの設定に出す「カードを声で聞くには」の案内。
 * アプリ自身は声を出さず(Google の情報を音声合成に使うのは利用規約で禁止)、スマホにもともとある
 * 読み上げ機能を使ってもらう。カードは @/lib/meshi/card-speech の順で読まれる。
 */
export function SpeechGuide() {
  return (
    <Furi>
      <section aria-labelledby="speech-guide-title" className="flex flex-col gap-2 border-t border-card-border pt-4">
        <p id="speech-guide-title" className="text-xs font-bold text-text-primary">
          カードを声で聞くには
        </p>
        <p className="text-xs text-text-secondary">
          スマホの読み上げ機能で、カードを「店名、ジャンル、距離、値段、特徴」の順に聞けます。
        </p>
        <div className="rounded-[14px] border border-card-border px-3 py-2 text-xs text-text-primary">
          <p className="font-bold">iPhone</p>
          <p>
            設定 → アクセシビリティ → 読み上げコンテンツ →「画面の読み上げ」をオン。聞きたいときは、2本指で画面のいちばん上から下へなぞります。
          </p>
        </div>
        <div className="rounded-[14px] border border-card-border px-3 py-2 text-xs text-text-primary">
          <p className="font-bold">Android</p>
          <p>
            設定 → ユーザー補助 →「選択して読み上げ」をオン。聞きたいときは、画面に出る読み上げのボタンを押してから、カードをタップします（機種によって名前が少し違います）。
          </p>
        </div>
        <p className="text-xs text-text-secondary">
          いつも VoiceOver・TalkBack を使っている方は、そのままカードを読み上げます。
        </p>
      </section>
    </Furi>
  );
}
