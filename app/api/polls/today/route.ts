import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiErrorResponse } from "@/lib/lunch/api-error";
import { employeeForRequest } from "@/lib/lunch/employee";
import { pollToday } from "@/lib/lunch/today";

// GET /api/polls/today（api.polls-today。docs/api-spec.md 3.2）
export async function GET() {
  try {
    const gate = await employeeForRequest();
    if (!gate.ok) return gate.response;
    const body = await pollToday(db(), gate.employee);
    return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiErrorResponse("internal_error");
  }
}
