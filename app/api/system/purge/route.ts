import type { NextRequest } from "next/server";
import { GET as purge } from "@/app/api/cron/purge/route";

// 時間割（vercel.json の crons は /api/system/ の住所だけを書ける）から呼ぶ口。
// 中身は GET /api/cron/purge（docs/api-spec.md 3.10）と同じで、同じ CRON_SECRET の確かめを通る。
export async function GET(request: NextRequest) {
  return purge(request);
}
