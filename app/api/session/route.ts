import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/lunch/api-error";
import { employeeForRequest } from "@/lib/lunch/employee";

// POST /api/session（api.session。docs/api-spec.md 3.1）
// 社内の認証を通った社員の行を、初めてのアクセスで作る。本文は読まない（名前・メール・役割を受け取らない）。
// 作ったときは 201、あったときは 200。返すのは自分の役割と状態だけ（識別子は返さない）。
export async function POST() {
  try {
    const gate = await employeeForRequest();
    if (!gate.ok) return gate.response;
    const { role, status } = gate.employee;
    return NextResponse.json({ role, status }, { status: gate.created ? 201 : 200, headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiErrorResponse("internal_error");
  }
}
