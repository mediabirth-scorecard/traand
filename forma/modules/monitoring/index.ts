// 基本モジュール「見張り」（FORMA の倉庫から取り込んだもの。書き換えない）。
// サーバーで起きたエラーを FORMA に知らせる。送るのは次の4つだけで、個人情報は送らない：
//   - エラーの種類の名前（TypeError など。英数字だけ）
//   - 画面・窓口の道の型（Next が渡す context.routePath。/users/[id] のような形。値・問い合わせ（?）は入らない）
//   - 指紋（種類の名前・道の型・エラーの最初の呼び出しの場所から作った 16 進。エラーの文は使わない）
//   - まとめた回数（同じ指紋は60秒に1回だけ送り、その間の回数を次に送る）
// 本文には署名を付ける（HMAC-SHA256、時刻つき。FORMA の憲法4）。
// 送り先・鍵の名前・合言葉は FORMA が Vercel の環境変数に置く（FORMA_MONITOR_URL・FORMA_MONITOR_KEY_ID・FORMA_MONITOR_SECRET）。なければ何もしない。
// node:crypto は使わず Web Crypto だけを使う（Node でも Edge でも同じに動く：docs/reviews/PR-289.md 軽-6）
// 1.1.0：画面で受け止めた失敗（ブラウザの中のエラー）を、エラーの画面から窓口 /api/client-errors を通して伏せた形でプロダクトのログに1行残す（FORMA の棚56。client-error.ts・error-screen.tsx・client-route.ts）。
//        FORMA へは送らない（ログインなしの窓口に届いた物を合言葉で署名して送ると、外から偽の知らせを作れるため。送るかは管理者の判断：docs/open-questions/tana56.md）
// 1.1.1：エラーの画面の「ホームへ戻る」を、わざと画面を丸ごと読み直す <a> のままにし、その理由と lint の止め方を書いた（#1062。lint が落ちていた）
// 1.2.0：エラーの画面を FOS デザインシステム第18版の画面の型（AppShell public ＋ StateSlot page の誤り）で組み直した（FORMA の計画 PR-4）。
//        言葉は同じ。「ホームへ戻る」は型の reload（画面を丸ごと読み直す <a>）。上の帯のプロダクトの名前は app/error.tsx・app/global-error.tsx が渡す
export const MONITORING_MODULE_VERSION = "1.2.0";

const NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
const ROUTE = /^\/[A-Za-z0-9/_.()[\]-]*$/;
const TIMEOUT_MS = 3000;
// 同じ指紋を送る間隔（この間に起きた回数はまとめて次に送る）
export const THROTTLE_MS = 60_000;
// 覚えておく指紋の数（壊れて違う指紋を出し続けても、メモリを使い切らない）
const MAX_TRACKED = 500;

export type MonitorReport = { kind: "error"; error_name: string; route: string; fingerprint: string; count?: number };

/** エラーの種類の名前（形が違えば Error） */
export function errorNameOf(error: unknown): string {
  const name = error instanceof Error ? error.name : "Error";
  return NAME.test(name) ? name : "Error";
}

/** 道の型。値・問い合わせが入りうる物は捨てて "/" にする */
export function routeOf(routePath: string | undefined): string {
  if (!routePath) return "/";
  const path = routePath.split("?")[0].split("#")[0];
  return path.length <= 200 && ROUTE.test(path) ? path : "/";
}

// エラーの最初の呼び出しの場所（ファイル名と行。エラーの文は含めない）
function firstFrame(error: unknown): string {
  if (!(error instanceof Error) || typeof error.stack !== "string") return "";
  const line = error.stack.split("\n").find((l) => l.trim().startsWith("at "));
  const m = line ? /\(?([^()\s]+:\d+):\d+\)?$/.exec(line.trim()) : null;
  return m ? m[1].replace(/^.*[\\/](app|lib|forma|components)[\\/]/, "$1/") : "";
}

const encoder = new TextEncoder();
const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

export async function buildReport(error: unknown, routePath: string | undefined): Promise<MonitorReport> {
  const errorName = errorNameOf(error);
  const route = routeOf(routePath);
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode([errorName, route, firstFrame(error)].join("\n")));
  return { kind: "error", error_name: errorName, route, fingerprint: hex(digest).slice(0, 32) };
}

/** 本文の署名（v1=HMAC-SHA256(合言葉, 時刻 + "." + 本文) の16進） */
export async function signBody(secret: string, timestamp: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return `v1=${hex(await crypto.subtle.sign("HMAC", key, encoder.encode(`${timestamp}.${body}`)))}`;
}

// 指紋ごとの、最後に送った時刻とまだ送っていない回数（インスタンスごと）
const pending = new Map<string, { sentAt: number; unsent: number }>();

/** 今送るか、まとめて後に回すか。送るときはまとめた回数を返す（送らないときは 0） */
export function takeCount(fingerprint: string, now: number = Date.now()): number {
  const seen = pending.get(fingerprint);
  if (seen && now - seen.sentAt < THROTTLE_MS) {
    seen.unsent += 1;
    return 0;
  }
  const count = (seen?.unsent ?? 0) + 1;
  pending.delete(fingerprint);
  if (pending.size >= MAX_TRACKED) {
    const oldest = pending.keys().next().value;
    if (oldest !== undefined) pending.delete(oldest);
  }
  pending.set(fingerprint, { sentAt: now, unsent: 0 });
  return count;
}

/** テスト用：覚えた指紋を忘れる */
export function resetThrottle(): void {
  pending.clear();
}

/** FORMA に送る。送れなくてもアプリは止めない（失敗は黙って捨てる。中身をログに出さない） */
export async function reportError(error: unknown, routePath: string | undefined, env: Record<string, string | undefined> = process.env): Promise<void> {
  const url = env.FORMA_MONITOR_URL;
  const keyId = env.FORMA_MONITOR_KEY_ID;
  const secret = env.FORMA_MONITOR_SECRET;
  if (!url || !keyId || !secret || !url.startsWith("https://")) return;
  try {
    const report = await buildReport(error, routePath);
    const count = takeCount(report.fingerprint);
    if (count === 0) return;
    const body = JSON.stringify(count > 1 ? { ...report, count } : report);
    const timestamp = String(Math.floor(Date.now() / 1000));
    await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Forma-Key": keyId,
        "X-Forma-Timestamp": timestamp,
        "X-Forma-Signature": await signBody(secret, timestamp, body),
      },
      body,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    // 送れなくても続ける
  }
}

/**
 * Next の instrumentation の onRequestError。プロダクトの instrumentation.ts は、これを渡すだけの1行にする
 * （道は Next が渡す型 context.routePath だけを使う。実際のパスは使わない：docs/reviews/PR-289.md 中-4）
 */
export async function onRequestError(error: unknown, _request: unknown, context: { routePath?: string }): Promise<void> {
  await reportError(error, context?.routePath);
}
