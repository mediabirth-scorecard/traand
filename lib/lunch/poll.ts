import type { Sql, Tx } from "@/lib/db";
import type { PollStatus } from "@/lib/lunch/access";
import { isBeforeDeadline, isBeforeOpen, jstDateOf } from "@/lib/lunch/schedule";

// 今日の投票日（app.lunch_polls）を読む・作る・時刻に合わせて進める（docs/api-spec.md 1.2・TRAAND-DL-008「投票日の状態の切り替え」）。
// status は pending → open → closed の一方向だけに進み、戻らない。移すのは時刻だけ（人の操作では動かない）。
// 受付開始 9:00・締め切り 11:30 は固定で、行には持たない（人の決め TRAAND-DR-034）。

type Db = Sql | Tx;

export type PollRow = { id: string; poll_date: string; status: PollStatus };

const ORDER: Record<PollStatus, number> = { pending: 0, open: 1, closed: 2 };

/** その時刻に、今日の投票日があるべき状態（9:00:00 から open、11:30:00 から closed） */
export function statusAt(now: Date): PollStatus {
  if (!isBeforeDeadline(now)) return "closed";
  if (!isBeforeOpen(now)) return "open";
  return "pending";
}

/** 今の状態を時刻に合わせて進めた状態。前の状態へは決して戻さない */
export function advanceStatus(current: PollStatus, now: Date): PollStatus {
  const target = statusAt(now);
  return ORDER[target] > ORDER[current] ? target : current;
}

/**
 * 今日の投票日の行を返す（無ければ pending で作り、時刻に合わせて進める）。
 * lock が true のときは行を for update で押さえる（同じトランザクションで数えて保存する窓口のため）。
 * 作るのは poll_date の一意で1行だけ（同時に作ろうとしても既にあれば作らない）。
 */
export async function todayPoll(sql: Db, now: Date, options: { lock?: boolean } = {}): Promise<PollRow & { changed: boolean }> {
  const day = jstDateOf(now);
  await sql`insert into app.lunch_polls (poll_date) values (${day}::date) on conflict (poll_date) do nothing`;
  const rows = options.lock
    ? await sql<PollRow[]>`select id, poll_date::text as poll_date, status from app.lunch_polls where poll_date = ${day}::date for update`
    : await sql<PollRow[]>`select id, poll_date::text as poll_date, status from app.lunch_polls where poll_date = ${day}::date`;
  const row = rows[0];
  if (!row) throw new Error("poll_row_missing");
  const next = advanceStatus(row.status, now);
  if (next === row.status) return { ...row, changed: false };
  // 進めるだけ（戻す更新は where で止める）
  const updated = await sql<PollRow[]>`
    update app.lunch_polls set status = ${next}
    where id = ${row.id}
      and (case status when 'pending' then 0 when 'open' then 1 else 2 end) < ${ORDER[next]}
    returning id, poll_date::text as poll_date, status`;
  return updated[0] ? { ...updated[0], changed: true } : { ...row, changed: false };
}

/** 前の日の投票日で closed になっていない物を closed に進める（定時の窓口）。進めた数を返す */
export async function closePastPolls(sql: Db, now: Date): Promise<number> {
  const day = jstDateOf(now);
  const rows = await sql<{ id: string }[]>`
    update app.lunch_polls set status = 'closed'
    where poll_date < ${day}::date and status <> 'closed'
    returning id`;
  return rows.length;
}
