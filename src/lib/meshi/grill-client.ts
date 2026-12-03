import type { GrillMessage, GrillReply } from "@/lib/meshi/grill";

/** AI の鍵がサーバーに設定されていない。 */
export class GrillNotReadyError extends Error {}

/**
 * Grill me の会話をサーバー(/api/grill)に送り、AI の次の質問か、決まった条件を受け取る。
 * 画面からは AI とのやりとりをこの関数だけで行う(AI の仕組みを替えるときはここを替える)。
 */
export async function askGrill(messages: GrillMessage[]): Promise<GrillReply> {
  const res = await fetch("/api/grill", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages }),
  });
  if (res.status === 503) throw new GrillNotReadyError("AI key is not set");
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as GrillReply;
}
