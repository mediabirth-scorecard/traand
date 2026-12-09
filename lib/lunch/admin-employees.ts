import type { Sql } from "@/lib/db";
import { canViewAccessLogs, canViewIdentities, isRole, type Actor, type EmployeeStatus, type Role } from "@/lib/lunch/access";

// 運営用の管理画面の読み取り（TRAAND-DL-007 ⑥ 権限表：ほかの社員の識別子・役割を見られるのは総務部長のみ）。
// 利用者の検索と状態の確認だけを行う。止める（status の変更）・役割の変更の画面と窓口は置かない
// （状態は社内の認証が通らなくなったときにシステムが inactive にする。役割は決められた手順で変える。docs/api-spec.md 0.）。
// 名前・メールは保存していないので出さない。

export type AdminEmployeeRow = { id: string; subject: string; role: Role; status: EmployeeStatus };

export const ADMIN_SEARCH_MAX = 64;
export const ADMIN_LIST_LIMIT = 50;

/** 検索語を整える（前後の空白を除き、長さを切る） */
export function normalizeQuery(raw: string | undefined | null): string {
  return (raw ?? "").trim().slice(0, ADMIN_SEARCH_MAX);
}

/** like の特別な字を字面として扱う */
export function escapeLike(q: string): string {
  return q.replace(/[\\%_]/g, (c) => `\\${c}`);
}

type Row = { id: string; auth_subject: string; role: string; status: string };

export type AccessLogRow = { id: string; employeeId: string; action: string; createdAt: string };
export const ACCESS_LOG_LIMIT = 50;

/** アクセス記録（新しい順）。総務部長だけが読める。そうでなければ null（何も読まない） */
export async function listAccessLogs(sql: Sql, actor: Actor): Promise<AccessLogRow[] | null> {
  if (!canViewAccessLogs(actor)) return null;
  const rows = await sql<{ id: string; employee_id: string; action: string; created_at: Date | string }[]>`
    select id, employee_id, action, created_at from app.access_logs
    order by created_at desc
    limit ${ACCESS_LOG_LIMIT}`;
  return rows.map((r) => ({
    id: r.id,
    employeeId: r.employee_id,
    action: r.action,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

/** 総務部長だけが読める。そうでなければ null（何も読まない） */
export async function searchEmployees(sql: Sql, actor: Actor, rawQuery?: string | null): Promise<AdminEmployeeRow[] | null> {
  if (!canViewIdentities(actor)) return null;
  const q = normalizeQuery(rawQuery);
  const rows = await sql<Row[]>`
    select id, auth_subject, role, status from app.employees
    where ${q === "" ? sql`true` : sql`auth_subject ilike ${`%${escapeLike(q)}%`}`}
    order by created_at asc
    limit ${ADMIN_LIST_LIMIT}`;
  return rows.map((r) => ({
    id: r.id,
    subject: r.auth_subject,
    role: isRole(r.role) ? r.role : "employee",
    status: r.status === "active" ? "active" : "inactive",
  }));
}
