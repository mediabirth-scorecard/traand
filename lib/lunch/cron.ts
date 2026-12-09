import type { Sql, Tx } from "@/lib/db";
import type { PollStatus } from "@/lib/lunch/access";
import { closePastPolls, todayPoll } from "@/lib/lunch/poll";
import { jstDateOf } from "@/lib/lunch/schedule";

// 定時の窓口の中身（docs/api-spec.md 3.9・3.10・TRAAND-DL-008「投票日の状態の切り替え」「保存期間」）。
// 状態は時刻だけで進め、戻さない。保存期間は作った日（日本時間）から90日。戻せる期間は無い。
// 通知は送らない。アクセス記録にも残さない（人の操作ではないため）。

export type PollTransitionResponse = { poll_date: string; status: PollStatus; changed: boolean };
export type PurgeResponse = { polls: number; candidates: number; votes: number; access_logs: number };

/** 保存期間（日） */
export const RETENTION_DAYS = 90;

/** 時刻に合わせて今日の投票日を進め、前の日の閉じていない投票日を closed にする。何度呼んでも同じ結果 */
export async function transitionPolls(sql: Sql, now: Date = new Date()): Promise<PollTransitionResponse> {
  return sql.begin((tx) => transitionPollsIn(tx, now));
}

/** transitionPolls の中身（呼ぶ側のトランザクションの中で動かす） */
export async function transitionPollsIn(tx: Tx, now: Date): Promise<PollTransitionResponse> {
  const poll = await todayPoll(tx, now, { lock: true });
  const closedPast = await closePastPolls(tx, now);
  return { poll_date: poll.poll_date, status: poll.status, changed: poll.changed || closedPast > 0 };
}

/**
 * 消す境目の日付（日本時間、YYYY-MM-DD）。作った日がこの日以前の物を消す（作った日 + 90日 ≦ 今日）。
 * 例：今日が 2027-04-10 なら境目は 2027-01-10。
 */
export function purgeCutoffOf(now: Date): string {
  const today = new Date(`${jstDateOf(now)}T00:00:00Z`);
  today.setUTCDate(today.getUTCDate() - RETENTION_DAYS);
  return today.toISOString().slice(0, 10);
}

/** 保存期間を過ぎた投票日（その日の候補と投票を一緒に）とアクセス記録を、1つのトランザクションで消す */
export async function purgeExpired(sql: Sql, now: Date = new Date()): Promise<PurgeResponse> {
  return sql.begin((tx) => purgeExpiredIn(tx, now));
}

/** purgeExpired の中身（呼ぶ側のトランザクションの中で動かす） */
export async function purgeExpiredIn(tx: Tx, now: Date): Promise<PurgeResponse> {
  const cutoff = purgeCutoffOf(now);
  const today = jstDateOf(now);
  // 消す投票日を先に押さえ、その日の投票 → 候補 → 投票日の順に同じトランザクションで消す（候補だけ・投票だけは残らない）
  const polls = await tx<{ id: string }[]>`
    select id from app.lunch_polls
    where (created_at at time zone 'Asia/Tokyo')::date <= ${cutoff}::date
      and poll_date <> ${today}::date
    for update`;
  let votes = 0;
  let candidates = 0;
  for (const poll of polls) {
    const v = await tx<{ id: string }[]>`delete from app.votes where poll_id = ${poll.id} returning id`;
    const c = await tx<{ id: string }[]>`delete from app.candidates where poll_id = ${poll.id} returning id`;
    await tx`delete from app.lunch_polls where id = ${poll.id}`;
    votes += v.length;
    candidates += c.length;
  }
  const logs = await tx<{ id: string }[]>`
    delete from app.access_logs
    where (created_at at time zone 'Asia/Tokyo')::date <= ${cutoff}::date
    returning id`;
  return { polls: polls.length, candidates, votes, access_logs: logs.length };
}
