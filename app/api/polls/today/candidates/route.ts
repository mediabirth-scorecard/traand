import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiErrorResponse } from "@/lib/lunch/api-error";
import { candidateNameOf, createCandidate, listCandidates } from "@/lib/lunch/candidates";
import { employeeForRequest } from "@/lib/lunch/employee";

// GET  /api/polls/today/candidates（api.candidates-list。docs/api-spec.md 3.3）
// POST /api/polls/today/candidates（api.candidates-create。docs/api-spec.md 3.4）
// 確かめと保存は createCandidate が1つのトランザクションで行う。本文・名前はログに出さない。

const NO_STORE = { "Cache-Control": "no-store" };

async function readBody(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

export async function GET() {
  try {
    const gate = await employeeForRequest();
    if (!gate.ok) return gate.response;
    const body = await listCandidates(db(), gate.employee);
    return NextResponse.json(body, { status: 200, headers: NO_STORE });
  } catch {
    return apiErrorResponse("internal_error");
  }
}

export async function POST(req: Request) {
  try {
    const name = candidateNameOf(await readBody(req));
    const gate = await employeeForRequest();
    // ログインしていない人には、本文の形より先に 401 を返す
    if (!gate.ok && gate.response.status === 401) return gate.response;
    if (name === null) return apiErrorResponse("invalid_request");
    if (!gate.ok) return gate.response;
    const result = await createCandidate(db(), gate.employee, name);
    if (!result.ok) return apiErrorResponse(result.code);
    return NextResponse.json({ candidate: result.candidate }, { status: 201, headers: NO_STORE });
  } catch {
    return apiErrorResponse("internal_error");
  }
}
