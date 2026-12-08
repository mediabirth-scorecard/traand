import {
  CLIENT_ERROR_MAX_BYTES,
  clientErrorLogLine,
  createThrottle,
  normalizeClientErrorReport,
} from "./client-error";

// 基本モジュール「見張り」（FORMA の倉庫から取り込んだもの。書き換えない）。
// POST /api/client-errors：エラーの画面が受け止めた失敗を、サーバーの記録（プロダクトの Vercel のログ）に1行残す（FORMA の棚56。FORMA 本体の #748 と同じ形）。
// FORMA の見張りへは送らない（ログインなしの窓口に届いた物を合言葉で署名して送ると、外から偽の知らせを作れるため。送るかは管理者の判断：docs/open-questions/tana56.md）
// 画面に出たエラーの番号（C-時刻-指紋 か digest）でこの行を探す。返事は中身なし（204）。
// - 受け取るのは種類の名前・スタックの頭のファイルと行・画面の道・指紋・番号・回数だけ（知らない項目があれば断る。エラーの文・入力の中身の項目はない）
// - 指紋はサーバーで作り直し、番号の最後の8桁と合わない物は断る。道はもう一度伏せる。回数は 1000 で切る（ブラウザを信じない）
// - 同じ指紋は60秒に1行だけ残し、その間の回数は次の行にまとめる。どの指紋でも、1つのインスタンスで1分に60行まで、送り元ごとに1分に10行まで
//   （指紋や送り元を変えて叩かれても記録を埋めない。1つの送り元が全員の枠を使い切らない。送り元の住所はログに出さない）
// - サーバーで起きたエラー（digest つき）も、番号と画面の道を結ぶためにログの1行を残す
// - DB を使わない（DB が止まって画面が開けないときこそ記録が要る）。同じサイトの画面からだけ受ける。大きさは 2KB まで（Content-Length が無くても 2KB を超えたら読むのをやめる）。
//   ログインは問わない（ログインの画面で起きた失敗も残す。/api/ はログインの部品が通す）
const throttle = createThrottle();
const LINES_PER_MINUTE = 60;
const LINES_PER_SOURCE_PER_MINUTE = 10;
// 1分の枠の中で覚える送り元の数（これを超えた送り元は、まとめて1つの送り元として数える）
const MAX_SOURCES = 500;
let windowStart = 0;
let linesInWindow = 0;
const linesBySource = new Map<string, number>();

/** 送り元（Vercel が付ける住所。無ければ「不明」）。数えるためだけに使い、ログには出さない */
function sourceOf(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return request.headers.get("x-real-ip")?.trim() || forwarded || "unknown";
}

/** 1分の枠の中で、まだ残してよいか（全体で60行・送り元ごとに10行） */
function takeLine(source: string, now: number = Date.now()): boolean {
  if (now - windowStart >= 60_000) {
    windowStart = now;
    linesInWindow = 0;
    linesBySource.clear();
  }
  const key = linesBySource.has(source) || linesBySource.size < MAX_SOURCES ? source : "overflow";
  const used = linesBySource.get(key) ?? 0;
  if (linesInWindow >= LINES_PER_MINUTE || used >= LINES_PER_SOURCE_PER_MINUTE) return false;
  linesInWindow += 1;
  linesBySource.set(key, used + 1);
  return true;
}

const empty = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

/** 本文を上限まで読む。超えたら null（Content-Length を信じずに、読んだ大きさで決める） */
async function readCapped(request: Request, max: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.byteLength;
  }
  return new TextDecoder().decode(all);
}

export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) return empty(403);
  const length = Number(request.headers.get("content-length") ?? "0");
  if (!Number.isFinite(length) || length > CLIENT_ERROR_MAX_BYTES) return empty(413);
  const raw = await readCapped(request, CLIENT_ERROR_MAX_BYTES);
  if (raw === null) return empty(413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return empty(400);
  }
  const report = normalizeClientErrorReport(body);
  if (!report) return empty(400);
  // 1分の枠で残せなかった指紋は「残した」ことにしない（次に届いたときに、まとめた回数で残す）
  const count = throttle(report.fingerprint, report.count, Date.now(), () => takeLine(sourceOf(request)));
  if (count > 0) console.error(clientErrorLogLine(report, count));
  return empty(204);
}
