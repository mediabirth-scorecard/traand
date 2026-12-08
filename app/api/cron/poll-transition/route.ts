import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { apiErrorResponse } from "@/lib/lunch/api-error";
import { isCronAuthorized } from "@/lib/lunch/cron-auth";
import { transitionPolls } from "@/lib/lunch/cron";

// GET /api/cron/poll-transition（api.cron-poll-transition。docs/api-spec.md 3.9）
// FORMA の時間割だけが CRON_SECRET を付けて呼ぶ。合わないときは何も変えずに 401 cron_unauthorized。
export async function GET(request: NextRequest) {
  if (!isCronAuthorized(request.headers)) return apiErrorResponse("cron_unauthorized");
  try {
    const body = await transitionPolls(db());
    return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiErrorResponse("internal_error");
  }
}
