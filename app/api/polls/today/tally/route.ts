import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiErrorResponse } from "@/lib/lunch/api-error";
import { employeeForRequest } from "@/lib/lunch/employee";
import { tallyToday } from "@/lib/lunch/today";

// GET /api/polls/today/tally（api.tally。docs/api-spec.md 3.8）
// 毎回サーバーで数え直して返す（キャッシュしない）。名前・得票数・順位だけで、だれがどこに投票したかは返さない。
export async function GET() {
  try {
    const gate = await employeeForRequest();
    if (!gate.ok) return gate.response;
    const body = await tallyToday(db());
    return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiErrorResponse("internal_error");
  }
}
