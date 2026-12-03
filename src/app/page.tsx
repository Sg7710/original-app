import { redirect } from "next/navigation";
import { MeshiApp } from "@/components/meshi/MeshiApp";
import { DisplayPrefs } from "@/components/DisplayPrefs";
import { createClient } from "@/lib/supabase/server";
import { isAuthBypassed } from "@/lib/meshi/dev-mode";

export default async function Home() {
  if (!isAuthBypassed()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) redirect("/login");
  }

  // 見やすさの設定(文字・ボタンの大きさ)はログイン後の画面にだけ当てる
  return (
    <>
      <DisplayPrefs />
      <MeshiApp />
    </>
  );
}
