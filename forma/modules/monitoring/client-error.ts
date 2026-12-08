// 基本モジュール「見張り」（FORMA の倉庫から取り込んだもの。書き換えない）。
// 画面で受け止めた失敗（エラーの画面 app/error.tsx・app/global-error.tsx）を、伏せた形でサーバーの記録（プロダクトのログ）に送る形（FORMA の棚56。FORMA 本体の #748 と同じ形）。
// 送るのは次だけで、個人情報・顧客の情報・鍵は送らない（FORMA の憲法3・9）：
//   - エラーの種類の名前（TypeError など。英数字だけ。形が違えば Error）
//   - スタックの頭（最大5行）の、ファイルの名前と行だけ（住所の持ち主・問い合わせ・桁・エラーの文は入れない）
//   - 画面の道（? と # より後は捨てる。数字だけ・UUID・長い文字の区切りは [id] にする。道に使わない文字があれば "/"）
//   - 指紋（種類の名前・道・最初の呼び出しの場所から作った8桁の16進。エラーの文は使わない）
//   - エラーの番号（C-時刻-指紋、または Next の digest）とまとめた回数
// エラーの文と入力の中身は送らない。ブラウザと窓口の両方で同じ関数を通す（窓口はブラウザを信じない）。
// ほかのファイルを読み込まない（ブラウザでもサーバーでも同じに動く）

export const CLIENT_ERROR_PATH = "/api/client-errors";
export const CLIENT_ERROR_MAX_BYTES = 2048;
/** 同じ指紋をまとめる間隔（この間に起きた回数は、次に送る・残すときにまとめる） */
export const CLIENT_ERROR_THROTTLE_MS = 60_000;
/** 1行にまとめる回数の上限（ブラウザの言う回数はこれで切る） */
export const CLIENT_ERROR_MAX_COUNT = 1000;
const MAX_FRAMES = 5;
const MAX_TRACKED = 500;

const NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
const ROUTE = /^\/[A-Za-z0-9/_.()[\]-]*$/;
const FRAME = /^[A-Za-z0-9_./()[\]@~-]{1,160}:\d{1,7}$/;
// メールの形（ファイルの住所に人の住所が入っていたら、その行は捨てる）
const EMAIL_LIKE = /[^\s@/]+@[^\s@/]+\.[A-Za-z]{2,}/;
const FINGERPRINT = /^[0-9a-f]{8}$/;
const DIGEST = /^[A-Za-z0-9_-]{1,64}$/;
// 画面の中で起きた失敗の番号は「C-時刻-指紋」だけ（指紋の無い番号は受けない）
const CLIENT_CODE = /^C-\d{8}T\d{6}Z-([0-9a-f]{8})$/;
// 値が入りうる道の区切り：数字だけ・UUID・24字より長い物
const ID_SEGMENT = /^(\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|.{25,})$/i;

export type ClientErrorBoundary = "app" | "global";

export type ClientErrorReport = {
  code: string;
  digest?: string;
  boundary: ClientErrorBoundary;
  error_name: string;
  route: string;
  frames: string[];
  fingerprint: string;
  count: number;
};

const isFrame = (f: unknown): f is string => typeof f === "string" && FRAME.test(f) && !EMAIL_LIKE.test(f);

/** エラーの種類の名前（形が違えば Error） */
export function errorNameOf(error: unknown): string {
  const name = error && typeof error === "object" && "name" in error ? (error as { name: unknown }).name : undefined;
  return typeof name === "string" && NAME.test(name) ? name : "Error";
}

/** 画面の道。? と # より後は捨て、値が入りうる区切りは [id] に、道に使わない文字があれば "/" */
export function routeOf(path: string | undefined): string {
  if (!path) return "/";
  const only = path.split("?")[0].split("#")[0];
  if (only.length > 200 || !ROUTE.test(only)) return "/";
  return only
    .split("/")
    .map((segment) => (ID_SEGMENT.test(segment) ? "[id]" : segment))
    .join("/");
}

/** スタックの1行から、ファイルの名前と行だけ（住所の持ち主・問い合わせ・桁は捨てる）。取れなければ null */
export function frameOf(line: string): string | null {
  const m = /\(?(\S+?):(\d+):\d+\)?$/.exec(line.trim());
  if (!m) return null;
  // 問い合わせ（?）と # を先に捨て、Firefox・Safari の「関数@」を外す（関数の名前に / が入っても外す。住所の中の @scope は残す）
  let file = m[1].split("?")[0].split("#")[0].replace(/^.*?@(?=[a-z][a-z0-9+.-]*:\/\/|\/)/i, "");
  file = file.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, ""); // https://住所 を捨てる
  file = file.replace(/^.*?\/(_next|app|lib|components|forma)\//, "$1/");
  file = file.replace(/^\/+/, "");
  const frame = `${file}:${m[2]}`;
  return isFrame(frame) ? frame : null;
}

// 呼び出しの行の形：V8 は「    at 〜」、Firefox・Safari は「関数@住所:行:桁」か「住所:行:桁」。
// 関数の名前には空白や / が入ることがある（Safari の「global code@」、Firefox の「Booking/<@」「async*」など）。住所は https:// などか / で始まり、空白が入らない。
// V8 の行が1つでもあれば V8 の行だけを使う（1行目の「名前: 文」の文に @ や :1:2 が入っていても拾わない）
const isV8CallLine = (line: string) => /^\s*at\s/.test(line);
const isGeckoCallLine = (line: string) => /^(?:[^@]*@)?(?:[a-z][a-z0-9+.-]*:\/\/|\/)\S*:\d+:\d+$/i.test(line.trim());

/** スタックの頭（最大5行）のファイルの名前と行。呼び出しの行だけを使う（エラーの文の行は使わない） */
export function framesOf(stack: unknown): string[] {
  if (typeof stack !== "string") return [];
  const lines = stack.split("\n");
  return lines
    .filter(lines.some(isV8CallLine) ? isV8CallLine : isGeckoCallLine)
    .map(frameOf)
    .filter((f): f is string => f !== null)
    .slice(0, MAX_FRAMES);
}

/** 指紋：種類の名前・道・最初の呼び出しの場所から作る8桁の16進（FNV-1a。秘密ではなく、同じエラーをまとめる印） */
export function fingerprintOf(errorName: string, route: string, firstFrame: string | undefined): string {
  let h = 0x811c9dc5;
  for (const ch of `${errorName}\n${route}\n${firstFrame ?? ""}`) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** エラーの番号：サーバーで起きたものは digest、画面の中で起きたもの（digest なし）は「C-起きた時刻（UTC）-指紋」 */
export function errorCode(digest: string | undefined, now: Date = new Date(), fingerprint?: string): string {
  if (digest && DIGEST.test(digest)) return digest;
  const at = `C-${now.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z")}`;
  return fingerprint && FINGERPRINT.test(fingerprint) ? `${at}-${fingerprint}` : at;
}

/** 受け止めた失敗から、送る形を作る（番号と回数は後で入れる） */
export function buildClientErrorReport(error: unknown, input: { boundary: ClientErrorBoundary; path: string }): Omit<ClientErrorReport, "code" | "count"> {
  const errorName = errorNameOf(error);
  const route = routeOf(input.path);
  const frames = framesOf(error && typeof error === "object" && "stack" in error ? (error as { stack: unknown }).stack : undefined);
  const digest = error && typeof error === "object" && "digest" in error ? (error as { digest: unknown }).digest : undefined;
  return {
    ...(typeof digest === "string" && DIGEST.test(digest) ? { digest } : {}),
    boundary: input.boundary,
    error_name: errorName,
    route,
    frames,
    fingerprint: fingerprintOf(errorName, route, frames[0]),
  };
}

const KEYS = new Set(["code", "digest", "boundary", "error_name", "route", "frames", "fingerprint", "count"]);

/**
 * 窓口で受けた本文の形を確かめ、ブラウザの言う指紋・回数を使わずに作り直す。形が違えば null（断る）。
 * 知らない項目（エラーの文など）があれば断る。道はもう一度伏せ、指紋はサーバーで作る。
 * 番号は digest ならそのまま（digest と同じ時だけ）、digest が無ければ C-時刻-指紋 で、最後の8桁がサーバーの指紋と合うときだけ受ける
 * （画面に出た番号で引けるよう、番号そのものは変えない。指紋の無い番号は断る）。回数は 1000 で切る
 */
export function normalizeClientErrorReport(body: unknown): ClientErrorReport | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  if (Object.keys(b).some((k) => !KEYS.has(k))) return null;
  if (typeof b.code !== "string") return null;
  if (b.digest !== undefined && (typeof b.digest !== "string" || !DIGEST.test(b.digest) || b.code !== b.digest)) return null;
  const suffix = CLIENT_CODE.exec(b.code)?.[1];
  if (b.digest === undefined && suffix === undefined) return null;
  if (b.boundary !== "app" && b.boundary !== "global") return null;
  if (typeof b.error_name !== "string" || !NAME.test(b.error_name)) return null;
  if (typeof b.route !== "string" || b.route.length > 200 || !ROUTE.test(b.route)) return null;
  if (!Array.isArray(b.frames) || b.frames.length > MAX_FRAMES || !b.frames.every(isFrame)) return null;
  if (typeof b.count !== "number" || !Number.isInteger(b.count) || b.count < 1 || b.count > 100_000) return null;
  const route = routeOf(b.route);
  const frames = b.frames as string[];
  const fingerprint = fingerprintOf(b.error_name, route, frames[0]);
  if (b.digest === undefined && suffix !== fingerprint) return null;
  return {
    code: b.code,
    ...(typeof b.digest === "string" ? { digest: b.digest } : {}),
    boundary: b.boundary,
    error_name: b.error_name,
    route,
    frames,
    fingerprint,
    count: Math.min(b.count, CLIENT_ERROR_MAX_COUNT),
  };
}

/**
 * 同じ指紋をまとめる（見張りの takeCount と同じ形）。今送る・残すなら、まとめた回数（前の間隔で残さなかった分＋今回）を返す。
 * 間隔の中の2回目からは 0（送らない・残さない）を返し、回数だけ増やす。覚える指紋は500まで。
 * allow（窓口の1分の枠など）が「残せない」と返したときは 0 を返し、残したことにしない（回数は次にまとめ、間隔も始めない。PR-767 点検 06:20 の軽）
 */
export function createThrottle(intervalMs: number = CLIENT_ERROR_THROTTLE_MS) {
  const pending = new Map<string, { sentAt: number; unsent: number }>();
  const remember = (fingerprint: string, entry: { sentAt: number; unsent: number }) => {
    pending.delete(fingerprint);
    if (pending.size >= MAX_TRACKED) {
      const oldest = pending.keys().next().value;
      if (oldest !== undefined) pending.delete(oldest);
    }
    pending.set(fingerprint, entry);
  };
  return (fingerprint: string, add: number = 1, now: number = Date.now(), allow: () => boolean = () => true): number => {
    const seen = pending.get(fingerprint);
    if (seen && now - seen.sentAt < intervalMs) {
      seen.unsent += add;
      return 0;
    }
    const count = Math.min((seen?.unsent ?? 0) + add, CLIENT_ERROR_MAX_COUNT);
    if (!allow()) {
      remember(fingerprint, { sentAt: seen?.sentAt ?? Number.NEGATIVE_INFINITY, unsent: count });
      return 0;
    }
    remember(fingerprint, { sentAt: now, unsent: 0 });
    return count;
  };
}

/** サーバーの記録に残す1行（承認役・作り手はエラーの番号でこの行を探す）。文・入力の中身は入らない */
export function clientErrorLogLine(report: ClientErrorReport, count: number): string {
  return `[client-error] ${JSON.stringify({
    code: report.code,
    boundary: report.boundary,
    error_name: report.error_name,
    route: report.route,
    frames: report.frames,
    fingerprint: report.fingerprint,
    count,
  })}`;
}
