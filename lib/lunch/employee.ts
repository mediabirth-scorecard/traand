import type { NextResponse } from "next/server";
import { currentUser, type SignedInUser } from "@/forma/modules/login";
import { db, type Sql } from "@/lib/db";
import { apiErrorResponse, type ApiError } from "@/lib/lunch/api-error";
import { isRole, type Actor, type EmployeeStatus } from "@/lib/lunch/access";

// 社内の認証を通った人を、このプロダクトの社員（app.employees）に結ぶ（TRAAND-DL-011 flow.auth-entry・access.employee-provisioning、
// docs/api-spec.md 1.3）。ログインそのものは倉庫の login モジュール（currentUser）に任せ、ここは社員の行と状態だけを見る。
// 保存するのは識別子（auth_subject）・役割・状態だけ。名前・メールは受け取らず、保存せず、返さない。識別子はログに出さない。

type EmployeeRow = { id: string; role: string; status: string };

function toActor(row: EmployeeRow): Actor {
  // 役割はデータベースの check で3つに限っている。万一合わない値なら、いちばん狭い employee として扱う
  const role = isRole(row.role) ? row.role : "employee";
  const status: EmployeeStatus = row.status === "active" ? "active" : "inactive";
  return { id: row.id, role, status };
}

/**
 * 識別子で社員の行を引き、無ければ作る（初めてのアクセスで作る。招待は送らない）。
 * 作るときの役割は employee、状態は active（社内の認証は役割を渡さない）。あれば役割も状態も書き換えない。
 * 同時に呼ばれても auth_subject の一意で行は1つ。
 */
export async function ensureEmployee(sql: Sql, authSubject: string): Promise<{ employee: Actor; created: boolean }> {
  const inserted = await sql<EmployeeRow[]>`
    insert into app.employees (auth_subject) values (${authSubject})
    on conflict (auth_subject) do nothing
    returning id, role, status`;
  if (inserted[0]) return { employee: toActor(inserted[0]), created: true };
  const found = await sql<EmployeeRow[]>`select id, role, status from app.employees where auth_subject = ${authSubject}`;
  if (!found[0]) throw new Error("employee_row_missing");
  return { employee: toActor(found[0]), created: false };
}

export type EmployeeGate =
  | { ok: true; employee: Actor; created: boolean }
  | { ok: false; response: NextResponse<ApiError> };

type GateDeps = { currentUser?: () => Promise<SignedInUser | null>; sql?: Sql };

/**
 * 社員の窓口の入口。社内の認証を通っていなければ 401 unauthenticated、
 * 社員の行が inactive なら 403 employee_inactive を返す（どの役割でも同じ）。
 * 通ったときは呼んだ社員（行の番号・役割・状態）を返す。
 */
export async function employeeForRequest(deps: GateDeps = {}): Promise<EmployeeGate> {
  const user = await (deps.currentUser ?? currentUser)();
  if (!user) return { ok: false, response: apiErrorResponse("unauthenticated") };
  const { employee, created } = await ensureEmployee(deps.sql ?? db(), user.id);
  if (employee.status !== "active") return { ok: false, response: apiErrorResponse("employee_inactive") };
  return { ok: true, employee, created };
}
