import type postgres from "postgres";
import { writeAudit } from "@/forma/modules/audit-log";
import { notify } from "@/forma/modules/notifications";
import { decide, type Actor, type ApprovalAction, type ApprovalState } from "./transitions";

// 基本モジュール「承認の流れ」（FORMA の倉庫から取り込んだもの。書き換えない）
export const APPROVALS_MODULE_VERSION = "1.0.0";
export { ApprovalError, decide, type Actor, type ApprovalAction, type ApprovalState } from "./transitions";

export async function requestApproval(
  tx: postgres.TransactionSql,
  input: { targetRef: string; approverId: string; requestedBy: string },
): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into app.approval_requests (target_ref, approver_id, requested_by)
    values (${input.targetRef}, ${input.approverId}, ${input.requestedBy}) returning id`;
  await writeAudit(tx, { actorId: input.requestedBy, actorKind: "user", action: "approval.request", target: `approval:${row.id}`, after: { target_ref: input.targetRef } });
  await notify(tx, { userId: input.approverId, kind: "approval.requested", targetRef: `approval:${row.id}` });
  return row.id;
}

export async function decideApproval(tx: postgres.TransactionSql, id: string, action: ApprovalAction, actor: Actor): Promise<ApprovalState> {
  const [row] = await tx<{ state: ApprovalState; approver_id: string; requested_by: string }[]>`
    select state, approver_id, requested_by from app.approval_requests where id = ${id} for update`;
  if (!row) throw new Error("NOT_FOUND");
  const next = decide(row.state, action, actor, row.approver_id);
  const reason = action.type === "send_back" ? action.reason : null;
  await tx`update app.approval_requests set state = ${next}, reason = ${reason}, decided_at = now() where id = ${id}`;
  await writeAudit(tx, { actorId: actor.id, actorKind: "user", action: `approval.${action.type}`, target: `approval:${id}`, before: { state: row.state }, after: { state: next } });
  await notify(tx, { userId: row.requested_by, kind: `approval.${next}`, targetRef: `approval:${id}` });
  return next;
}
