import type { Sql, Tx } from "@/lib/db";
import type { ErrorCode } from "@/lib/lunch/api-error";
import {
  candidateFlagsFor,
  decideCandidateRemove,
  decideCandidateRestore,
  mayIncludeRegisteredBy,
  type Actor,
  type CandidateStatus,
  type PollStatus,
} from "@/lib/lunch/access";
import { CANDIDATE_LIMIT, type CandidateItem } from "@/lib/lunch/candidates";
import { todayPoll } from "@/lib/lunch/poll";
import { isUuid } from "@/lib/lunch/vote";
import { countWriteAttempt, writeAccessLog } from "@/lib/lunch/write-log";

// 候補を消す・戻す（docs/api-spec.md 3.5・3.6、TRAAND-DL-008「候補を消す・戻せる人」「候補を消せる条件と戻せる期間」
// 「消す操作と投票が同時のとき」「候補の上限」「候補の名前」）。
// 投票の窓口と同じ順（投票日の行 → 候補の行）で for update で押さえてから確かめ、同じトランザクションで印を付ける・外す。
// 行は消さない（status と removed_at だけを変える）。時刻は保存する時のサーバーの時刻で見る。

export const RESTORE_SUFFIX = ":restore";

export type ManageResult = { ok: true; candidate: CandidateItem } | { ok: false; code: ErrorCode };

/** DELETE の道の id（:restore の付いた物・uuid でない物は null） */
export function removeIdOf(id: string): string | null {
  if (id.endsWith(RESTORE_SUFFIX)) return null;
  return isUuid(id) ? id.toLowerCase() : null;
}

type Row = {
  id: string;
  name: string;
  status: CandidateStatus;
  registered_by: string;
  auth_subject: string;
  has_votes: boolean;
};

async function lockCandidate(tx: Tx, pollId: string, candidateId: string): Promise<Row | null> {
  const rows = await tx<Row[]>`
    select c.id, c.name, c.status, c.registered_by, e.auth_subject,
      exists (select 1 from app.votes v where v.candidate_id = c.id) as has_votes
    from app.candidates c
    join app.employees e on e.id = c.registered_by
    where c.id = ${candidateId} and c.poll_id = ${pollId}
    for update of c`;
  return rows[0] ?? null;
}

function itemOf(actor: Actor, row: Row, status: CandidateStatus, pollStatus: PollStatus, now: Date): CandidateItem {
  const facts = { registeredBy: row.registered_by, status, hasVotes: row.has_votes };
  const item: CandidateItem = { id: row.id, name: row.name, status, ...candidateFlagsFor(actor, facts, pollStatus, now) };
  if (mayIncludeRegisteredBy(actor)) item.registered_by = row.auth_subject;
  return item;
}

/** 候補に消した印を付ける（3.5 の 2〜7 の順）。断ったときも回数の数えまで進んだ物は確定させる */
export async function removeCandidate(
  sql: Sql,
  actor: Actor,
  candidateId: string,
  clock: () => Date = () => new Date(),
): Promise<ManageResult> {
  return sql.begin(async (tx) => {
    const now = clock();
    const poll = await todayPoll(tx, now, { lock: true });
    const row = await lockCandidate(tx, poll.id, candidateId);
    if (!row) return { ok: false as const, code: "not_found" as const };
    const facts = { registeredBy: row.registered_by, status: row.status, hasVotes: row.has_votes };
    const decision = decideCandidateRemove(actor, facts, poll.status, now);
    if (!decision.allowed) return { ok: false as const, code: decision.code };
    if (!(await countWriteAttempt(tx, actor.id, now))) return { ok: false as const, code: "rate_limited" as const };
    // 業務ルール14：消す側も投票日の行と候補の行を for update で押さえたまま、書き込む文の中でもう一度
    // 「投票が1件も付いていない」ことを確かめる。先に保存された投票があれば印は付かない。
    const updated = await tx<{ id: string }[]>`
      update app.candidates set status = 'removed', removed_at = ${now}
      where id = ${row.id} and status = 'active'
        and not exists (select 1 from app.votes v where v.candidate_id = ${row.id})
      returning id`;
    if (!updated[0]) {
      const voted = await tx<{ id: string }[]>`select id from app.votes where candidate_id = ${row.id} limit 1`;
      return { ok: false as const, code: voted[0] ? ("candidate_has_votes" as const) : ("candidate_not_active" as const) };
    }
    await writeAccessLog(tx, actor.id, "candidate.remove", now);
    return { ok: true as const, candidate: itemOf(actor, row, "removed", poll.status, now) };
  });
}

/** 消した印を外して戻す（3.6 の 2〜8 の順）。上限と同名は投票日の行を押さえて数える */
export async function restoreCandidate(
  sql: Sql,
  actor: Actor,
  candidateId: string,
  clock: () => Date = () => new Date(),
): Promise<ManageResult> {
  return sql.begin(async (tx) => {
    const now = clock();
    const poll = await todayPoll(tx, now, { lock: true });
    const row = await lockCandidate(tx, poll.id, candidateId);
    if (!row) return { ok: false as const, code: "not_found" as const };
    const facts = { registeredBy: row.registered_by, status: row.status, hasVotes: row.has_votes };
    const decision = decideCandidateRestore(actor, facts, poll.status, now);
    if (!decision.allowed) return { ok: false as const, code: decision.code };
    const [c] = await tx<{ n: number }[]>`
      select count(*)::int as n from app.candidates where poll_id = ${poll.id} and status = 'active'`;
    if ((c?.n ?? 0) >= CANDIDATE_LIMIT) return { ok: false as const, code: "candidate_limit" as const };
    const same = await tx<{ id: string }[]>`
      select id from app.candidates where poll_id = ${poll.id} and status = 'active' and name = ${row.name} limit 1`;
    if (same[0]) return { ok: false as const, code: "duplicate_name" as const };
    if (!(await countWriteAttempt(tx, actor.id, now))) return { ok: false as const, code: "rate_limited" as const };
    const updated = await tx<{ id: string }[]>`
      update app.candidates set status = 'active', removed_at = null
      where id = ${row.id} and status = 'removed'
      returning id`;
    if (!updated[0]) return { ok: false as const, code: "candidate_not_removed" as const };
    await writeAccessLog(tx, actor.id, "candidate.restore", now);
    return { ok: true as const, candidate: itemOf(actor, row, "active", poll.status, now) };
  });
}
