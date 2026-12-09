import type { Sql } from "@/lib/db";
import type { ErrorCode } from "@/lib/lunch/api-error";
import {
  candidateFlagsFor,
  decideCandidateCreate,
  isOwnerOrChief,
  mayIncludeRegisteredBy,
  type Actor,
  type CandidateStatus,
  type PollStatus,
} from "@/lib/lunch/access";
import { isValidCandidateName } from "@/lib/lunch/candidates-name";
import { todayPoll } from "@/lib/lunch/poll";
import { countWriteAttempt, writeAccessLog } from "@/lib/lunch/write-log";

// 候補の一覧と登録（docs/api-spec.md 3.3・3.4、TRAAND-DL-008「候補を登録できる人と時間」「候補の上限」「候補の名前」）。
// 登録は投票日の行を for update で押さえてから、締め切り・名前の長さ・同名・上限・回数を確かめ、同じトランザクションで保存する。
// 時刻は保存する時のサーバーの時刻で見る。受付前（pending）でも登録できる（決め直し TRAAND-AF-006）。

export { CANDIDATE_NAME_MAX, isValidCandidateName, nameLength } from "@/lib/lunch/candidates-name";
export const CANDIDATE_LIMIT = 10;

export type CandidateItem = {
  id: string;
  name: string;
  status: CandidateStatus;
  mine: boolean;
  can_remove: boolean;
  can_restore: boolean;
  registered_by?: string;
};

export type CandidatesResponse = { status: PollStatus; candidates: CandidateItem[]; removed: CandidateItem[] };

export type CreateResult = { ok: true; candidate: CandidateItem } | { ok: false; code: ErrorCode };

/** 本文から名前の文字列を取り出す（name が文字列でなければ null）。前後の空白は除く */
export function candidateNameOf(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return null;
  const name = (body as { name?: unknown }).name;
  return typeof name === "string" ? name.trim() : null;
}

type Row = {
  id: string;
  name: string;
  status: CandidateStatus;
  registered_by: string;
  auth_subject: string;
  has_votes: boolean;
};

function itemOf(actor: Actor, row: Row, pollStatus: PollStatus, now: Date): CandidateItem {
  const facts = { registeredBy: row.registered_by, status: row.status, hasVotes: row.has_votes };
  const item: CandidateItem = { id: row.id, name: row.name, status: row.status, ...candidateFlagsFor(actor, facts, pollStatus, now) };
  // 登録者の識別子は総務部長の呼び出しにだけ付ける（access.identity-view）
  if (mayIncludeRegisteredBy(actor)) item.registered_by = row.auth_subject;
  return item;
}

/** 今日の候補（active は登録した順。removed は呼んだ社員が戻せる人の物だけ）。得票数は返さない */
export async function listCandidates(sql: Sql, actor: Actor, now: Date = new Date()): Promise<CandidatesResponse> {
  return sql.begin(async (tx) => {
    const poll = await todayPoll(tx, now);
    const rows = await tx<Row[]>`
      select c.id, c.name, c.status, c.registered_by, e.auth_subject,
        exists (select 1 from app.votes v where v.candidate_id = c.id) as has_votes
      from app.candidates c
      join app.employees e on e.id = c.registered_by
      where c.poll_id = ${poll.id}
      order by c.created_at asc, c.id asc`;
    const candidates = rows.filter((r) => r.status === "active").map((r) => itemOf(actor, r, poll.status, now));
    const removed = rows
      .filter((r) => r.status === "removed" && isOwnerOrChief(actor, { registeredBy: r.registered_by }))
      .map((r) => itemOf(actor, r, poll.status, now));
    return { status: poll.status, candidates, removed };
  });
}

/**
 * 候補を1件登録する（確かめの順は docs/api-spec.md 3.4 の 2〜6）。
 * 断ったときも、回数の数えまで進んだ呼び出しは数えを残す（throw せずに結果で返して確定させる）。
 */
export async function createCandidate(
  sql: Sql,
  actor: Actor,
  rawName: string,
  clock: () => Date = () => new Date(),
): Promise<CreateResult> {
  const name = rawName.trim();
  return sql.begin(async (tx) => {
    const now = clock();
    const poll = await todayPoll(tx, now, { lock: true });
    const decision = decideCandidateCreate(actor, poll.status, now);
    if (!decision.allowed) return { ok: false as const, code: decision.code };
    if (!isValidCandidateName(name)) return { ok: false as const, code: "invalid_name" as const };
    const same = await tx<{ id: string }[]>`
      select id from app.candidates where poll_id = ${poll.id} and status = 'active' and name = ${name} limit 1`;
    if (same[0]) return { ok: false as const, code: "duplicate_name" as const };
    const [c] = await tx<{ n: number }[]>`
      select count(*)::int as n from app.candidates where poll_id = ${poll.id} and status = 'active'`;
    if ((c?.n ?? 0) >= CANDIDATE_LIMIT) return { ok: false as const, code: "candidate_limit" as const };
    // 書き込みの回数の制限（1分30回・429 rate_limited）。⑦ の外の守りとして人の決め TRAAND-DR-035 で戻した
    if (!(await countWriteAttempt(tx, actor.id, now))) return { ok: false as const, code: "rate_limited" as const };
    const saved = await tx<{ id: string; name: string }[]>`
      insert into app.candidates (poll_id, registered_by, name, created_at)
      values (${poll.id}, ${actor.id}, ${name}, ${now})
      on conflict (poll_id, name) where status = 'active' do nothing
      returning id, name`;
    if (!saved[0]) return { ok: false as const, code: "duplicate_name" as const };
    await writeAccessLog(tx, actor.id, "candidate.create", now);
    const facts = { registeredBy: actor.id, status: "active" as const, hasVotes: false };
    const candidate: CandidateItem = {
      id: saved[0].id,
      name: saved[0].name,
      status: "active",
      ...candidateFlagsFor(actor, facts, poll.status, now),
    };
    if (mayIncludeRegisteredBy(actor)) {
      const [me] = await tx<{ auth_subject: string }[]>`select auth_subject from app.employees where id = ${actor.id}`;
      if (me) candidate.registered_by = me.auth_subject;
    }
    return { ok: true as const, candidate };
  });
}
