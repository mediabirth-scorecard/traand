import type { Sql } from "@/lib/db";
import type { ErrorCode } from "@/lib/lunch/api-error";
import { decideVote, type Actor, type CandidateStatus } from "@/lib/lunch/access";
import { recordVoteDouble } from "@/lib/lunch/metrics";
import { todayPoll } from "@/lib/lunch/poll";
import { isVotingWindow } from "@/lib/lunch/schedule";
import { countWriteAttempt, writeAccessLog } from "@/lib/lunch/write-log";

// 投票を保存する（docs/api-spec.md 3.7・TRAAND-DL-008「投票を保存するときのサーバーの確認」「1人1票と二重の投票」
// 「同時に押したとき」「締め切りの瞬間」）。確かめと保存は1つのトランザクションでまとめて行い、
// 時刻は保存する時のサーバーの時刻で見る。取り消し・変更はしない。選んだ候補はログにも記録にも出さない。

export type VoteResult = { ok: true } | { ok: false; code: ErrorCode };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** 本文から候補の番号を取り出す（形が合わなければ null） */
export function candidateIdOf(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return null;
  const id = (body as { candidate_id?: unknown }).candidate_id;
  return isUuid(id) ? id.toLowerCase() : null;
}

/**
 * 投票する。now は呼ぶ側が渡さなければ、トランザクションの中でサーバーの時刻を取る。
 * 断ったときも、回数の数えまで進んだ呼び出しは数えを残す（throw せずに結果で返して確定させる）。
 */
export async function castVote(sql: Sql, actor: Actor, candidateId: string, clock: () => Date = () => new Date()): Promise<VoteResult> {
  return sql.begin(async (tx) => {
    const now = clock();
    const poll = await todayPoll(tx, now, { lock: true });
    const voted = await tx<{ id: string }[]>`
      select id from app.votes where poll_id = ${poll.id} and employee_id = ${actor.id} limit 1`;
    // 候補の行を押さえて確かめる（消す操作と同時のとき、先に保存された方だけ通る）
    const cand = await tx<{ status: CandidateStatus }[]>`
      select status from app.candidates where id = ${candidateId} and poll_id = ${poll.id} for update`;
    const decision = decideVote(actor, poll.status, now, voted.length > 0, cand[0] ?? null);
    if (!decision.allowed) {
      if (decision.code === "already_voted") recordVoteDouble(poll.poll_date);
      return { ok: false as const, code: decision.code };
    }
    // 投票日の当日 9:00:00〜11:29:59 だけ（前日以前には投票できない。業務ルール1・業務ルール7）
    if (!isVotingWindow(poll.poll_date, now)) return { ok: false as const, code: "poll_not_open" as const };
    if (!(await countWriteAttempt(tx, actor.id, now))) return { ok: false as const, code: "rate_limited" as const };
    const saved = await tx<{ id: string }[]>`
      insert into app.votes (poll_id, employee_id, candidate_id, voted_at)
      values (${poll.id}, ${actor.id}, ${candidateId}, ${now})
      on conflict (poll_id, employee_id) do nothing
      returning id`;
    if (!saved[0]) {
      recordVoteDouble(poll.poll_date);
      return { ok: false as const, code: "already_voted" as const };
    }
    await writeAccessLog(tx, actor.id, "vote.create", now);
    return { ok: true as const };
  });
}
