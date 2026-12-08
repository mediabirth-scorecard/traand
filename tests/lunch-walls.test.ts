import { afterAll, describe, expect, it } from "vitest";
import { asUserTx, closeWallDb, hasWallDb, wallTx, type WallTx } from "./helpers/wall-as-user";

// 壁の試験：ランチ投票の4つの表（app.employees・app.lunch_polls・app.candidates・app.votes。0012_lunch_core.sql）。
// TRAAND-DL-011 の access.tally-view・access.identity-view のとおり、ログインした人の役からは直に読めず書けない（読み書きはサーバーだけ）。
// 表の名前は TRAAND-DL-004 の lunch_polls（人の決め TRAAND-DR-034）。
const codeOf = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error ? String((error as { code: unknown }).code) : "番号の無い誤り";

type Seed = { employeeA: string; employeeB: string; subjectA: string; subjectB: string; poll: string; otherPoll: string; candidate: string; otherCandidate: string };

/** 持ち主の役のまま、2人の社員・2日分の投票日・候補・投票を入れる */
async function seed(tx: WallTx): Promise<Seed> {
  const subjectA = crypto.randomUUID();
  const subjectB = crypto.randomUUID();
  const [a] = await tx<{ id: string }[]>`insert into app.employees (auth_subject) values (${subjectA}) returning id`;
  const [b] = await tx<{ id: string }[]>`insert into app.employees (auth_subject, role) values (${subjectB}, 'general_affairs_chief') returning id`;
  const [p] = await tx<{ id: string }[]>`insert into app.lunch_polls (poll_date, status) values ('2099-01-05', 'open') returning id`;
  const [q] = await tx<{ id: string }[]>`insert into app.lunch_polls (poll_date) values ('2099-01-06') returning id`;
  const [c] = await tx<{ id: string }[]>`insert into app.candidates (poll_id, registered_by, name) values (${p!.id}, ${a!.id}, 'そば') returning id`;
  const [d] = await tx<{ id: string }[]>`insert into app.candidates (poll_id, registered_by, name) values (${q!.id}, ${b!.id}, 'カレー') returning id`;
  await tx`insert into app.votes (poll_id, employee_id, candidate_id) values (${p!.id}, ${a!.id}, ${c!.id})`;
  return { employeeA: a!.id, employeeB: b!.id, subjectA, subjectB, poll: p!.id, otherPoll: q!.id, candidate: c!.id, otherCandidate: d!.id };
}

const TABLES = ["employees", "lunch_polls", "candidates", "votes"] as const;

describe.skipIf(!hasWallDb)("壁：ランチ投票の表は、ログインした人の役から直に読めず書けない", () => {
  afterAll(closeWallDb);

  it("持ち主の役では行が見え、ログインした人の役では4つの表とも読むのを断られる（42501）", async () => {
    const seen = await wallTx(async (tx) => {
      const s = await seed(tx);
      const owner = await tx<{ n: number }[]>`select count(*)::int as n from app.votes where poll_id = ${s.poll}`;
      const asUser: Record<string, string> = {};
      for (const table of TABLES) {
        asUser[table] = await asUserTx(tx, s.subjectA, (user) => user`select * from ${user("app." + table)}`).then(
          (rows) => `読めた:${rows.length}`,
          codeOf,
        );
      }
      return { owner: owner[0]?.n, asUser };
    });
    expect(seen.owner).toBe(1);
    expect(seen.asUser).toEqual({ employees: "42501", lunch_polls: "42501", candidates: "42501", votes: "42501" });
  });

  it("ログインした人の役では、投票・候補・社員の役割・投票日の状態を直に書けない（42501）", async () => {
    const seen = await wallTx(async (tx) => {
      const s = await seed(tx);
      const as = (fn: (user: WallTx) => Promise<unknown>) => asUserTx(tx, s.subjectA, fn).then(() => "書けた", codeOf);
      const vote = await as((u) => u`insert into app.votes (poll_id, employee_id, candidate_id) values (${s.otherPoll}, ${s.employeeA}, ${s.otherCandidate})`);
      const candidate = await as((u) => u`insert into app.candidates (poll_id, registered_by, name) values (${s.poll}, ${s.employeeA}, 'うどん')`);
      const removeOther = await as((u) => u`update app.candidates set status = 'removed', removed_at = now() where id = ${s.otherCandidate}`);
      const role = await as((u) => u`update app.employees set role = 'general_affairs_chief' where id = ${s.employeeA}`);
      const poll = await as((u) => u`update app.lunch_polls set status = 'open' where id = ${s.otherPoll}`);
      const deleteVote = await as((u) => u`delete from app.votes where poll_id = ${s.poll}`);
      const [after] = await tx<{ role: string; votes: number }[]>`
        select (select role from app.employees where id = ${s.employeeA}) as role,
               (select count(*)::int from app.votes where poll_id = ${s.poll}) as votes`;
      return { vote, candidate, removeOther, role, poll, deleteVote, after };
    });
    expect(seen).toEqual({
      vote: "42501",
      candidate: "42501",
      removeOther: "42501",
      role: "42501",
      poll: "42501",
      deleteVote: "42501",
      after: { role: "employee", votes: 1 },
    });
  });
});
