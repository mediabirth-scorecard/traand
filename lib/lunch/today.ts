import type { Sql } from "@/lib/db";
import type { Actor, PollStatus } from "@/lib/lunch/access";
import { todayPoll } from "@/lib/lunch/poll";
import { jstIso, tallyOf, type TallyRow } from "@/lib/lunch/tally";

// 読む窓口の中身（docs/api-spec.md 3.2・3.8）。どちらも今日の投票日を読むときに、同じトランザクションで
// 「時刻に合わせて進める」を当てる（1.2）。集計は毎回数え直し、置いておかない。

export type PollTodayResponse = { poll_date: string; status: PollStatus; candidate_count: number; has_voted: boolean };
export type TallyResponse = { status: PollStatus; counted_at: string; rows: TallyRow[] };

/** 今日の投票日の様子（選んだ候補は返さない） */
export async function pollToday(sql: Sql, actor: Actor, now: Date = new Date()): Promise<PollTodayResponse> {
  return sql.begin(async (tx) => {
    const poll = await todayPoll(tx, now);
    const [c] = await tx<{ n: number }[]>`
      select count(*)::int as n from app.candidates where poll_id = ${poll.id} and status = 'active'`;
    const voted = await tx<{ id: string }[]>`
      select id from app.votes where poll_id = ${poll.id} and employee_id = ${actor.id} limit 1`;
    return { poll_date: poll.poll_date, status: poll.status, candidate_count: c?.n ?? 0, has_voted: voted.length > 0 };
  });
}

/** 今日の集計（名前・得票数・順位だけ。全ての役割が、どの状態でも見られる） */
export async function tallyToday(sql: Sql, now: Date = new Date()): Promise<TallyResponse> {
  return sql.begin(async (tx) => {
    const poll = await todayPoll(tx, now);
    const rows = await tallyOf(tx, poll.id);
    return { status: poll.status, counted_at: jstIso(now), rows };
  });
}
