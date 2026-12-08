"use client";

import { useEffect, useState } from "react";
import type { ClientErrorBoundary } from "./client-error";
import { prepareErrorReport, sendErrorReport } from "./error-report";

// 基本モジュール「見張り」（FORMA の倉庫から取り込んだもの。書き換えない）。
// エラーの画面の、見た目の無いフック（FORMA のカード LOOK-ZERO-E）。見た目（JSX・CSS・デザインシステムの部品）はここに置かない。
// 送る形を作る・送る純粋な道は error-report.ts（react を読まない）にある

/**
 * 受け止めた失敗を伏せた形でサーバーの記録に送り、画面に出すエラーの番号を返す。
 * 番号は最初に描いたときに1回だけ決めて覚える（描き直すたびに変わると、画面の番号と記録が合わない）。
 * エラーの文と入力の中身は送らない。送れなくても画面は変えない
 */
export function useErrorReport(error: Error & { digest?: string }, boundary: ClientErrorBoundary): string {
  const [state] = useState(() => prepareErrorReport(error, boundary, typeof window === "undefined" ? "/" : window.location.pathname));
  useEffect(() => {
    sendErrorReport(state);
  }, [state]);
  return state.code;
}
