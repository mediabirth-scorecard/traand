import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { apiErrorResponse } from "@/lib/lunch/api-error";
import { isCronAuthorized } from "@/lib/lunch/cron-auth";
import { purgeExpired } from "@/lib/lunch/cron";

// GET /api/cron/purge（api.cron-purge。docs/api-spec.md 3.10）
// 保存期間（90日）を過ぎた投票日・候補・投票とアクセス記録を消す。数だけを返す。
export async function GET(request: NextRequest) {
  if (!isCronAuthorized(request.headers)) return apiErrorResponse("cron_unauthorized");
  try {
    const body = await purgeExpired(db());
    return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiErrorResponse("internal_error");
  }
}
