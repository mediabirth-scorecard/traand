import type postgres from "postgres";

// 基本モジュール「監査ログ」（FORMA の倉庫から取り込んだもの。書き換えない）
// 誰が・いつ・何に・変更前と後。個人情報や秘密の中身は入れない
export const AUDIT_LOG_MODULE_VERSION = "1.0.0";

export type AuditEntry = {
  actorId: string | null;
  actorKind: "user" | "system" | "ai";
  action: string;
  target: string;
  before?: unknown;
  after?: unknown;
};

export async function writeAudit(tx: postgres.TransactionSql, entry: AuditEntry): Promise<void> {
  await tx`
    insert into app.audit_logs (actor_id, actor_kind, action, target, before, after)
    values (
      ${entry.actorId}, ${entry.actorKind}, ${entry.action}, ${entry.target},
      ${entry.before === undefined || entry.before === null ? null : tx.json(entry.before as never)},
      ${entry.after === undefined || entry.after === null ? null : tx.json(entry.after as never)}
    )`;
}
