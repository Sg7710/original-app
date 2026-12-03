import { PollPage } from "@/components/meshi/PollPage";
import { DisplayPrefs } from "@/components/DisplayPrefs";

/** 投票ページ。友達はログインなしで開く(src/lib/supabase/proxy.ts で /poll を公開)。 */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // 見やすさの設定(文字・ボタンの大きさ)。ログインしていない友達は標準のまま
  return (
    <>
      <DisplayPrefs />
      <PollPage id={id} />
    </>
  );
}
