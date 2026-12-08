import type { NextRequest } from "next/server";
import { GET as pollTransition } from "@/app/api/cron/poll-transition/route";

// 時間割（vercel.json の crons は /api/system/ の住所だけを書ける）から呼ぶ口。
// 中身は GET /api/cron/poll-transition（docs/api-spec.md 3.9）と同じで、同じ CRON_SECRET の確かめを通る。
export async function GET(request: NextRequest) {
  return pollTransition(request);
}
