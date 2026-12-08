import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiErrorResponse } from "@/lib/lunch/api-error";
import { employeeForRequest } from "@/lib/lunch/employee";
import { candidateIdOf, castVote } from "@/lib/lunch/vote";

// POST /api/polls/today/votes（api.votes-create。docs/api-spec.md 3.7）
// 確かめと保存は castVote が1つのトランザクションでまとめて行い、時刻は保存する時のサーバーの時刻で見る。
// 選んだ候補は応答にもログにも出さない。取り消し・変更の窓口は置かない。

async function readBody(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const candidateId = candidateIdOf(await readBody(req));
    const gate = await employeeForRequest();
    // ログインしていない人には、本文の形より先に 401 を返す
    if (!gate.ok && gate.response.status === 401) return gate.response;
    // 1. 本文の形 → 2. 社員が使えるか（docs/api-spec.md 3.7 の順）
    if (!candidateId) return apiErrorResponse("invalid_request");
    if (!gate.ok) return gate.response;
    const result = await castVote(db(), gate.employee, candidateId);
    if (!result.ok) return apiErrorResponse(result.code);
    return NextResponse.json({ voted: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiErrorResponse("internal_error");
  }
}
