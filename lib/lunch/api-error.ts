import { NextResponse } from "next/server";

// 窓口のエラーの形（docs/api-spec.md 1.4）。code の字面と HTTP の状態は API 仕様のまま、
// message は文言の一覧（docs/copy-list.md 5.）のまま。

export type ErrorCode =
  | "unauthenticated"
  | "employee_inactive"
  | "invalid_request"
  | "invalid_name"
  | "duplicate_name"
  | "candidate_limit"
  | "poll_closed"
  | "poll_not_open"
  | "already_voted"
  | "candidate_unavailable"
  | "candidate_has_votes"
  | "candidate_not_active"
  | "candidate_not_removed"
  | "forbidden"
  | "not_found"
  | "rate_limited"
  | "cron_unauthorized"
  | "internal_error";

export type ApiError = { error: { code: ErrorCode; message: string } };

export const API_ERRORS: Record<ErrorCode, { status: number; message: string }> = {
  unauthenticated: { status: 401, message: "ログインしてください。" },
  employee_inactive: { status: 403, message: "この社員は使えません。総務部へ問い合わせてください。" },
  invalid_request: { status: 400, message: "入力の形が正しくありません。" },
  invalid_name: { status: 400, message: "1〜50文字で入力してください。" },
  duplicate_name: { status: 409, message: "この名前はすでに登録されています。" },
  candidate_limit: { status: 409, message: "候補は10件までです。" },
  poll_closed: { status: 409, message: "投票は締め切りました。" },
  poll_not_open: { status: 409, message: "受付は9:00からです。" },
  already_voted: { status: 409, message: "投票済みです。" },
  candidate_unavailable: { status: 409, message: "この候補は選べません。" },
  candidate_has_votes: { status: 409, message: "投票が付いた候補は消せません。" },
  candidate_not_active: { status: 409, message: "この候補はすでに消しています。" },
  candidate_not_removed: { status: 409, message: "この候補は消していません。" },
  forbidden: { status: 403, message: "この候補は操作できません。" },
  not_found: { status: 404, message: "候補が見つかりません。" },
  rate_limited: { status: 429, message: "回数が多すぎます。少し待ってください。" },
  cron_unauthorized: { status: 401, message: "認証できません。" },
  internal_error: { status: 500, message: "処理できませんでした。もう一度お試しください。" },
};

/** 断りの応答。キャッシュさせない（1.8）。429 には Retry-After（秒）を付ける（1.4） */
export function apiErrorResponse(code: ErrorCode, options: { retryAfterSeconds?: number } = {}): NextResponse<ApiError> {
  const { status, message } = API_ERRORS[code];
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (code === "rate_limited") headers["Retry-After"] = String(Math.max(1, Math.ceil(options.retryAfterSeconds ?? 60)));
  return NextResponse.json({ error: { code, message } }, { status, headers });
}
