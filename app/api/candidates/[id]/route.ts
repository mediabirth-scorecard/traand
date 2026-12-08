import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiErrorResponse } from "@/lib/lunch/api-error";
import { removeCandidate, removeIdOf, restoreCandidate, RESTORE_SUFFIX } from "@/lib/lunch/candidate-remove";
import { employeeForRequest } from "@/lib/lunch/employee";

// DELETE /api/candidates/{id}（api.candidates-delete。docs/api-spec.md 3.5）
// POST   /api/candidates/{id}:restore（api.candidates-restore。docs/api-spec.md 3.6）
// {id}:restore は動的な区切りにならないため、POST の中で id.endsWith(":restore") の字面で振り分ける。
// 確かめと保存は removeCandidate・restoreCandidate が1つのトランザクションで行う。

const NO_STORE = { "Cache-Control": "no-store" };

type Ctx = { params: Promise<{ id: string }> };

function decoded(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const id = decoded((await ctx.params).id);
    const gate = await employeeForRequest();
    if (!gate.ok) return gate.response;
    const candidateId = removeIdOf(id);
    if (candidateId === null) return apiErrorResponse("invalid_request");
    const result = await removeCandidate(db(), gate.employee, candidateId);
    if (!result.ok) return apiErrorResponse(result.code);
    return NextResponse.json({ candidate: result.candidate }, { status: 200, headers: NO_STORE });
  } catch {
    return apiErrorResponse("internal_error");
  }
}

export async function POST(_req: Request, ctx: Ctx) {
  try {
    const id = decoded((await ctx.params).id);
    const gate = await employeeForRequest();
    if (!gate.ok) return gate.response;
    // ":restore" の付かない POST は窓口が無い（3.6）
    if (!id.endsWith(":restore")) return apiErrorResponse("not_found");
    const base = id.slice(0, -RESTORE_SUFFIX.length);
    const candidateId = removeIdOf(base);
    if (candidateId === null) return apiErrorResponse("invalid_request");
    const result = await restoreCandidate(db(), gate.employee, candidateId);
    if (!result.ok) return apiErrorResponse(result.code);
    return NextResponse.json({ candidate: result.candidate }, { status: 200, headers: NO_STORE });
  } catch {
    return apiErrorResponse("internal_error");
  }
}
