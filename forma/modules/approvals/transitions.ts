// 承認の流れの状態遷移（純粋な関数）。表にない遷移はエラー。差し戻しは理由が必須。承認は人だけ
export type ApprovalState = "requested" | "approved" | "sent_back";
export type ApprovalAction = { type: "approve" } | { type: "send_back"; reason: string };
export type Actor = { id: string; kind: "user" | "ai" | "system" };

export class ApprovalError extends Error {
  constructor(readonly code: "INVALID_TRANSITION" | "REASON_REQUIRED" | "AI_NOT_ALLOWED" | "FORBIDDEN") {
    super(code);
    this.name = "ApprovalError";
  }
}

export function decide(state: ApprovalState, action: ApprovalAction, actor: Actor, approverId: string): ApprovalState {
  if (actor.kind !== "user") throw new ApprovalError("AI_NOT_ALLOWED");
  if (actor.id !== approverId) throw new ApprovalError("FORBIDDEN");
  if (state !== "requested") throw new ApprovalError("INVALID_TRANSITION");
  if (action.type === "approve") return "approved";
  if (action.reason.trim() === "") throw new ApprovalError("REASON_REQUIRED");
  return "sent_back";
}
