import { buildClientErrorReport, CLIENT_ERROR_PATH, createThrottle, errorCode, type ClientErrorBoundary, type ClientErrorReport } from "./client-error";

// 基本モジュール「見張り」（FORMA の倉庫から取り込んだもの。書き換えない）。
// 画面で受け止めた失敗を伏せた形でサーバーの記録に送る、見た目の無い純粋な道（FORMA のカード LOOK-ZERO-E。error-screen.tsx から切り出した）。
// 見た目（JSX・CSS・デザインシステムの部品）と react はここで読まない。フック useErrorReport は use-error-report.ts（use client の印つき）にある。
// どんな見た目のエラーの画面からも useErrorReport を呼べば、画面に出すエラーの番号が返り、サーバーの記録（窓口 /api/client-errors）にその番号で引ける1行が残る。
// 送るのはエラーの種類の名前・スタックの頭のファイルと行・画面の道・指紋・番号・回数だけ（client-error.ts）。エラーの文と入力の中身は送らない

export type PreparedErrorReport = { report: Omit<ClientErrorReport, "code" | "count">; code: string };

/** 受け止めた失敗から、送る形と画面に出すエラーの番号を作る（純粋な関数。番号は digest か「C-時刻-指紋」） */
export function prepareErrorReport(error: Error & { digest?: string }, boundary: ClientErrorBoundary, path: string, now: Date = new Date()): PreparedErrorReport {
  const report = buildClientErrorReport(error, { boundary, path });
  return { report, code: errorCode(error.digest, now, report.fingerprint) };
}

// ブラウザの中でも、同じ指紋は60秒に1回だけ送り、その間の回数は次に送る（繰り返し描き直すエラーで窓口を叩き続けない）
const throttle = createThrottle();

/**
 * 伏せた形を窓口に送る。同じ指紋を間隔の中で2回目からは送らない（送った本文を返す。送らなければ null）。
 * 送れなくても投げない（画面は変えない）
 */
export function sendErrorReport(
  prepared: PreparedErrorReport,
  deps: { take?: (fingerprint: string) => number; send?: typeof fetch } = {},
): ClientErrorReport | null {
  const count = (deps.take ?? throttle)(prepared.report.fingerprint);
  if (count === 0) return null;
  const body: ClientErrorReport = { ...prepared.report, code: prepared.code, count };
  void (deps.send ?? fetch)(CLIENT_ERROR_PATH, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "same-origin",
    keepalive: true,
    cache: "no-store",
  }).catch(() => undefined);
  return body;
}
