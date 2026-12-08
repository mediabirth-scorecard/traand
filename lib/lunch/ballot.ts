import type { Sql } from "@/lib/db";
import type { Actor, PollStatus } from "@/lib/lunch/access";
import { todayPoll } from "@/lib/lunch/poll";
import type { ErrorCode } from "@/lib/lunch/api-error";

// S01 投票（TRAAND-DL-012#2）の最初の表示に要る物を、サーバーで読む。
// 今日の投票日の状態（docs/api-spec.md 1.2 の「時刻に合わせて進める」を当てる）・使える（active）候補・自分が投票済みか。
// 選んだ候補は読まない・返さない（TRAAND-DL-008「見られる情報と個人情報」）。

export type BallotCandidate = { id: string; name: string };
export type Ballot = { status: PollStatus; candidates: BallotCandidate[]; has_voted: boolean };

/** 今日の投票の画面の中身（候補は登録した順。消した印の付いた候補は出さない） */
export async function ballotToday(sql: Sql, actor: Actor, now: Date = new Date()): Promise<Ballot> {
  return sql.begin(async (tx) => {
    const poll = await todayPoll(tx, now);
    const candidates = await tx<BallotCandidate[]>`
      select id, name from app.candidates
      where poll_id = ${poll.id} and status = 'active'
      order by created_at asc, id asc`;
    const voted = await tx<{ id: string }[]>`
      select id from app.votes where poll_id = ${poll.id} and employee_id = ${actor.id} limit 1`;
    return { status: poll.status, candidates: [...candidates], has_voted: voted.length > 0 };
  });
}

/** 画面に出す言葉（docs/api-spec.md 1.4 の字面・TRAAND-DL-008「知らせ」） */
export const VOTE_TEXT = {
  title: "今日の投票",
  submit: "投票する",
  voted: "投票しました",
  alreadyVoted: "投票済みです。",
  closed: "投票は締め切りました。",
  notOpen: "受付は9:00からです。",
  failed: "投票できませんでした",
  empty: "候補はまだありません",
  seeTally: "集計を見る",
  addCandidate: "候補を追加する",
  choose: "今日の候補",
} as const;

/** 投票の画面の帯に出す一文（状態と投票済みから決める。投票できないときの理由） */
export function ballotNotice(status: PollStatus, hasVoted: boolean): string | null {
  if (status === "closed") return VOTE_TEXT.closed;
  if (hasVoted) return VOTE_TEXT.alreadyVoted;
  if (status === "pending") return VOTE_TEXT.notOpen;
  return null;
}

/** 投票できる状態か（画面の表示だけ。確かめはサーバーの窓口が行う） */
export function canVoteNow(status: PollStatus, hasVoted: boolean): boolean {
  return status === "open" && !hasVoted;
}

export type VoteOutcome =
  | { kind: "voted" }
  | { kind: "already_voted" }
  | { kind: "closed" }
  | { kind: "not_open" }
  | { kind: "unauthenticated" }
  | { kind: "failed"; message: string };

/** 窓口の返事（HTTP の状態と code）を画面の結果に */
export function voteOutcomeOf(status: number, code: ErrorCode | null, message: string | null): VoteOutcome {
  if (status === 201) return { kind: "voted" };
  if (status === 401) return { kind: "unauthenticated" };
  if (code === "already_voted") return { kind: "already_voted" };
  if (code === "poll_closed") return { kind: "closed" };
  if (code === "poll_not_open") return { kind: "not_open" };
  return { kind: "failed", message: message ?? VOTE_TEXT.failed };
}
