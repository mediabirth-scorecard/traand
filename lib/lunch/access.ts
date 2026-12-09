import { isBeforeDeadline, isBeforeOpen } from "@/lib/lunch/schedule";
import type { ErrorCode } from "@/lib/lunch/api-error";

// だれが何をしてよいか（TRAAND-DL-007 ⑥ 権限表・TRAAND-DL-008 ⑦ 業務ルール・TRAAND-DL-011 access.*・docs/api-spec.md）。
// 画面で隠すだけにせず、窓口はサーバーでこの判定を通す（access.server-enforcement）。
// 判定は値だけを見る（データベースを読まない）。行を押さえる・数える・回数を数えるのは窓口の処理が行う。

export type Role = "employee" | "general_affairs" | "general_affairs_chief";
export type EmployeeStatus = "active" | "inactive";
export type PollStatus = "pending" | "open" | "closed";
export type CandidateStatus = "active" | "removed";

export const ROLES: readonly Role[] = ["employee", "general_affairs", "general_affairs_chief"];

/** 窓口を呼んだ社員（employees の行の番号・役割・状態だけ。名前・メールは持たない） */
export type Actor = { id: string; role: Role; status: EmployeeStatus };

/** 候補の判定に要る物（登録者は employees の行の番号） */
export type CandidateFacts = { registeredBy: string; status: CandidateStatus; hasVotes: boolean };

export type Decision = { allowed: true } | { allowed: false; code: ErrorCode };

const ALLOW: Decision = { allowed: true };
const deny = (code: ErrorCode): Decision => ({ allowed: false, code });

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function isActive(actor: Actor): boolean {
  return actor.status === "active";
}

/** 総務部長（general_affairs_chief）か。総務部（general_affairs）は社員と同じ操作だけ */
export function isChief(actor: Actor): boolean {
  return actor.role === "general_affairs_chief";
}

const chiefOnly = (actor: Actor) => isActive(actor) && isChief(actor);

/** ほかの社員の識別子・役割を見られるか（総務部長のみ。access.identity-view） */
export const canViewIdentities = chiefOnly;
/**
 * アクセス記録を見られるか（総務部長のみ。access.audit-log-view・業務ルール18）。
 * active の総務部長だけが true。見る道は運営用の管理画面 /admin（lib/lunch/admin-employees.ts の listAccessLogs がこの判定を通す）。
 */
export const canViewAccessLogs = chiefOnly;
/** 社員の役割を変えられるか（総務部長のみ。画面・窓口は置かず決められた手順で行う。access.role-change） */
export const canChangeRole = chiefOnly;

/** だれがどの候補に投票したかを見られるか。どの役割も見られない（総務部長も含む。access.tally-view） */
export function canViewVoteChoices(): false {
  return false;
}

/** 受付開始と締め切りの時刻を変えられるか。どの役割も変えられない（access.fixed-schedule） */
export function canChangeSchedule(): false {
  return false;
}

/** 社員の窓口に入れるか（inactive は 403 employee_inactive） */
export function decideEmployeeAccess(actor: Actor): Decision {
  return isActive(actor) ? ALLOW : deny("employee_inactive");
}

/** 集計を見られるか。全ての役割が、受付前・受付中・締切済みのどれでも見られる */
export function decideTallyView(actor: Actor): Decision {
  return decideEmployeeAccess(actor);
}

/** 締め切りの後か（状態が closed か、サーバーの時刻が 11:30:00 以降） */
function isPastDeadline(pollStatus: PollStatus, now: Date): boolean {
  return pollStatus === "closed" || !isBeforeDeadline(now);
}

/** 候補を登録できるか（全ての役割。受付前と受付中の間、11:30:00 より前。docs/api-spec.md 3.4 の 2） */
export function decideCandidateCreate(actor: Actor, pollStatus: PollStatus, now: Date): Decision {
  if (!isActive(actor)) return deny("employee_inactive");
  if (isPastDeadline(pollStatus, now)) return deny("poll_closed");
  return ALLOW;
}

/** 候補を消す・戻す人か（登録した本人か総務部長。総務部もほかの人の候補は不可） */
export function isOwnerOrChief(actor: Actor, candidate: Pick<CandidateFacts, "registeredBy">): boolean {
  return candidate.registeredBy === actor.id || isChief(actor);
}

/** 候補を消せるか（docs/api-spec.md 3.5 の 3〜6 の順） */
export function decideCandidateRemove(actor: Actor, candidate: CandidateFacts, pollStatus: PollStatus, now: Date): Decision {
  if (!isActive(actor)) return deny("employee_inactive");
  if (!isOwnerOrChief(actor, candidate)) return deny("forbidden");
  if (isPastDeadline(pollStatus, now)) return deny("poll_closed");
  if (candidate.status !== "active") return deny("candidate_not_active");
  if (candidate.hasVotes) return deny("candidate_has_votes");
  return ALLOW;
}

/** 候補を戻せるか（docs/api-spec.md 3.6 の 3〜5 の順。上限と同名は窓口が投票日の行を押さえて数える） */
export function decideCandidateRestore(actor: Actor, candidate: CandidateFacts, pollStatus: PollStatus, now: Date): Decision {
  if (!isActive(actor)) return deny("employee_inactive");
  if (!isOwnerOrChief(actor, candidate)) return deny("forbidden");
  if (isPastDeadline(pollStatus, now)) return deny("poll_closed");
  if (candidate.status !== "removed") return deny("candidate_not_removed");
  return ALLOW;
}

/**
 * 投票できるか（サーバーの確認4つ。docs/api-spec.md 3.7 の 2〜5）。
 * candidate は今日の投票日の候補として見つかった物（見つからないときは null）。
 */
export function decideVote(
  actor: Actor,
  pollStatus: PollStatus,
  now: Date,
  alreadyVoted: boolean,
  candidate: Pick<CandidateFacts, "status"> | null,
): Decision {
  if (!isActive(actor)) return deny("employee_inactive");
  if (isPastDeadline(pollStatus, now)) return deny("poll_closed");
  if (pollStatus !== "open" || isBeforeOpen(now)) return deny("poll_not_open");
  if (alreadyVoted) return deny("already_voted");
  if (!candidate || candidate.status !== "active") return deny("candidate_unavailable");
  return ALLOW;
}

/** 候補の一覧に添える印（docs/api-spec.md 3.3 の mine・can_remove・can_restore） */
export function candidateFlagsFor(actor: Actor, candidate: CandidateFacts, pollStatus: PollStatus, now: Date) {
  return {
    mine: candidate.registeredBy === actor.id,
    can_remove: decideCandidateRemove(actor, candidate, pollStatus, now).allowed,
    can_restore: decideCandidateRestore(actor, candidate, pollStatus, now).allowed,
  };
}

/** 登録者の識別子を応答に付けてよいか（総務部長の呼び出しにだけ。access.identity-view） */
export const mayIncludeRegisteredBy = canViewIdentities;
