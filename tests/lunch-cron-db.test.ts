import { afterAll, describe, expect, it } from "vitest";
import { purgeCutoffOf, purgeExpiredIn, transitionPollsIn } from "@/lib/lunch/cron";
import { closeWallDb, hasWallDb, wallTx, type WallTx } from "./helpers/wall-as-user";

// 定時の処理（lib/lunch/cron.ts）を本物の DB で動かす（持ち主の役。終わりに全部取り消す）。
// 時刻はサーバーの時刻を差しかえて渡す（日本時間 = UTC + 9 時間）。

describe("業務ルール19 保存期間の数え方（DB なし）", () => {
  it("業務ルール19：今日が 2027-04-10 なら、2027-01-10 に作った物までを消す", () => {
    expect(purgeCutoffOf(new Date("2027-04-10T03:00:00+09:00"))).toBe("2027-01-10");
    // 日本時間で日付を見る（UTC ではまだ前の日）
    expect(purgeCutoffOf(new Date("2027-04-10T00:30:00+09:00"))).toBe("2027-01-10");
    expect(purgeCutoffOf(new Date("2027-04-09T23:59:59+09:00"))).toBe("2027-01-09");
  });
});

async function pollWith(tx: WallTx, day: string, createdAt: string) {
  const [e] = await tx<{ id: string }[]>`insert into app.employees (auth_subject) values (${crypto.randomUUID()}) returning id`;
  const [p] = await tx<{ id: string }[]>`
    insert into app.lunch_polls (poll_date, created_at) values (${day}::date, ${createdAt}::timestamptz) returning id`;
  const [c] = await tx<{ id: string }[]>`
    insert into app.candidates (poll_id, registered_by, name) values (${p!.id}, ${e!.id}, 'カレー店') returning id`;
  await tx`insert into app.votes (poll_id, employee_id, candidate_id) values (${p!.id}, ${e!.id}, ${c!.id})`;
  return { employee: e!.id, poll: p!.id, candidate: c!.id };
}

const statusOf = async (tx: WallTx, day: string) =>
  (await tx<{ status: string }[]>`select status from app.lunch_polls where poll_date = ${day}::date`)[0]?.status;

describe.skipIf(!hasWallDb)("業務ルール2・業務ルール19 定時の処理（本物の DB）", () => {
  afterAll(closeWallDb);

  it("業務ルール2：9:00 に pending から open、11:30 に closed へ進み、戻らない。何度呼んでも同じ", async () => {
    const seen = await wallTx(async (tx) => {
      const before = await transitionPollsIn(tx, new Date("2099-03-02T08:59:59+09:00"));
      const open = await transitionPollsIn(tx, new Date("2099-03-02T09:00:00+09:00"));
      const again = await transitionPollsIn(tx, new Date("2099-03-02T09:00:05+09:00"));
      const closed = await transitionPollsIn(tx, new Date("2099-03-02T11:30:00+09:00"));
      const back = await transitionPollsIn(tx, new Date("2099-03-02T10:00:00+09:00"));
      return { before, open, again, closed, back, stored: await statusOf(tx, "2099-03-02") };
    });
    expect(seen.before.status).toBe("pending");
    expect(seen.open).toMatchObject({ poll_date: "2099-03-02", status: "open", changed: true });
    expect(seen.again).toEqual({ poll_date: "2099-03-02", status: "open", changed: false });
    expect(seen.closed).toMatchObject({ status: "closed", changed: true });
    expect(seen.back).toEqual({ poll_date: "2099-03-02", status: "closed", changed: false });
    expect(seen.stored).toBe("closed");
  });

  it("業務ルール2：前の日の投票日で閉じていない物は closed に進める", async () => {
    const seen = await wallTx(async (tx) => {
      await tx`insert into app.lunch_polls (poll_date, status) values ('2099-03-03', 'open')`;
      await transitionPollsIn(tx, new Date("2099-03-04T08:00:00+09:00"));
      return { past: await statusOf(tx, "2099-03-03"), today: await statusOf(tx, "2099-03-04") };
    });
    expect(seen).toEqual({ past: "closed", today: "pending" });
  });

  it("業務ルール19：作った日から90日たった投票日は候補と投票と一緒に消し、89日の物とアクセス記録は残す", async () => {
    const seen = await wallTx(async (tx) => {
      const old = await pollWith(tx, "2099-01-10", "2099-01-10T08:00:00+09:00");
      const young = await pollWith(tx, "2099-01-11", "2099-01-11T00:00:00+09:00");
      await tx`insert into app.access_logs (employee_id, action, created_at) values (${old.employee}, 'vote.create', '2099-01-10T23:59:00+09:00')`;
      await tx`insert into app.access_logs (employee_id, action, created_at) values (${young.employee}, 'vote.create', '2099-01-11T00:00:00+09:00')`;
      const result = await purgeExpiredIn(tx, new Date("2099-04-10T03:00:00+09:00"));
      const [left] = await tx<{ op: number; oc: number; ov: number; yp: number; yc: number; yv: number; ol: number; yl: number }[]>`
        select (select count(*)::int from app.lunch_polls where id = ${old.poll}) as op,
               (select count(*)::int from app.candidates where poll_id = ${old.poll}) as oc,
               (select count(*)::int from app.votes where poll_id = ${old.poll}) as ov,
               (select count(*)::int from app.lunch_polls where id = ${young.poll}) as yp,
               (select count(*)::int from app.candidates where poll_id = ${young.poll}) as yc,
               (select count(*)::int from app.votes where poll_id = ${young.poll}) as yv,
               (select count(*)::int from app.access_logs where employee_id = ${old.employee}) as ol,
               (select count(*)::int from app.access_logs where employee_id = ${young.employee}) as yl`;
      return { result, left };
    });
    expect(seen.left).toEqual({ op: 0, oc: 0, ov: 0, yp: 1, yc: 1, yv: 1, ol: 0, yl: 1 });
    expect(seen.result.polls).toBeGreaterThanOrEqual(1);
    expect(seen.result.candidates).toBeGreaterThanOrEqual(1);
    expect(seen.result.votes).toBeGreaterThanOrEqual(1);
    expect(seen.result.access_logs).toBeGreaterThanOrEqual(1);
  });

  it("業務ルール19：今日の投票日は消さない", async () => {
    const seen = await wallTx(async (tx) => {
      const today = await pollWith(tx, "2099-04-10", "2099-01-01T00:00:00+09:00");
      await purgeExpiredIn(tx, new Date("2099-04-10T03:00:00+09:00"));
      return (await tx<{ n: number }[]>`select count(*)::int as n from app.lunch_polls where id = ${today.poll}`)[0]?.n;
    });
    expect(seen).toBe(1);
  });
});
