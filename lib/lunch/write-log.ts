import type { Tx } from "@/lib/db";

// 書き込みの回数の制限（docs/api-spec.md 1.5）とアクセス記録（1.6）。
// 回数はサーバー（データベース app.write_attempts）で数える。1人1分に30回まで、31回目からは断る。
// アクセス記録（app.access_logs）は、書き込みが保存されたときだけ同じトランザクションで1行残す。
// 持つのは社員の行の番号・操作・日時だけ。選んだ候補・名前・メールは入れない。

export const WRITE_LIMIT_PER_MINUTE = 30;
export const WRITE_WINDOW_SECONDS = 60;

export type AccessAction = "candidate.create" | "candidate.remove" | "candidate.restore" | "vote.create" | "employee.role_change";

/** 直前の1分に数えた回数から、今回を受けてよいか（今回を含めて30回まで） */
export function withinLimit(countInWindowBeforeThis: number): boolean {
  return countInWindowBeforeThis < WRITE_LIMIT_PER_MINUTE;
}

/**
 * 今回の書き込みを1回数え、制限の中かを返す（断った呼び出しも数える）。
 * 同じ社員の数えを並べるため、社員の行を押さえてから数える。
 */
export async function countWriteAttempt(tx: Tx, employeeId: string, now: Date): Promise<boolean> {
  await tx`select id from app.employees where id = ${employeeId} for update`;
  const since = new Date(now.getTime() - WRITE_WINDOW_SECONDS * 1000);
  const rows = await tx<{ n: number }[]>`
    select count(*)::int as n from app.write_attempts
    where employee_id = ${employeeId} and attempted_at > ${since}`;
  await tx`insert into app.write_attempts (employee_id, attempted_at) values (${employeeId}, ${now})`;
  return withinLimit(rows[0]?.n ?? 0);
}

/** アクセス記録を1行残す（保存と同じトランザクションで呼ぶ） */
export async function writeAccessLog(tx: Tx, employeeId: string, action: AccessAction, now: Date): Promise<void> {
  await tx`insert into app.access_logs (employee_id, action, created_at) values (${employeeId}, ${action}, ${now})`;
}
