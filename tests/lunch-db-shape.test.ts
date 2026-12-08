import { afterAll, describe, expect, it } from "vitest";
import { closeWallDb, hasWallDb, wallTx, type WallTx } from "./helpers/wall-as-user";

// データベースの形の試験（0012_lunch_core.sql）：TRAAND-DL-004 の「二重の投票を防ぐ決まり」「候補の数え違いを防ぐ決まり」
// 「消したときの扱い」を、本物の DB で確かめる（持ち主の役。終わりに全部取り消す）。
const codeOf = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error ? String((error as { code: unknown }).code) : "番号の無い誤り";
const attempt = (tx: WallTx, fn: (sp: WallTx) => Promise<unknown>) => tx.savepoint(fn).then(() => "保存した", codeOf);

async function base(tx: WallTx, day: string) {
  const [e] = await tx<{ id: string }[]>`insert into app.employees (auth_subject) values (${crypto.randomUUID()}) returning id`;
  const [p] = await tx<{ id: string }[]>`insert into app.lunch_polls (poll_date) values (${day}) returning id, status`;
  const [c] = await tx<{ id: string }[]>`insert into app.candidates (poll_id, registered_by, name) values (${p!.id}, ${e!.id}, 'そば') returning id`;
  return { employee: e!.id, poll: p!.id, candidate: c!.id };
}

describe.skipIf(!hasWallDb)("データベースの形：ランチ投票の表", () => {
  afterAll(closeWallDb);

  it("投票日は1日に1つで、作った直後は pending。状態は pending・open・closed だけ", async () => {
    const seen = await wallTx(async (tx) => {
      const [p] = await tx<{ status: string }[]>`insert into app.lunch_polls (poll_date) values ('2099-02-01') returning status`;
      const twice = await attempt(tx, (sp) => sp`insert into app.lunch_polls (poll_date) values ('2099-02-01')`);
      const badStatus = await attempt(tx, (sp) => sp`insert into app.lunch_polls (poll_date, status) values ('2099-02-02', 'paused')`);
      const cols = await tx<{ column_name: string }[]>`
        select column_name from information_schema.columns where table_schema = 'app' and table_name = 'lunch_polls' order by column_name`;
      return { first: p?.status, twice, badStatus, cols: cols.map((c) => c.column_name) };
    });
    expect(seen).toEqual({ first: "pending", twice: "23505", badStatus: "23514", cols: ["created_at", "id", "poll_date", "status"] });
  });

  it("1人が同じ日に2回投票しても、2回目は保存されない", async () => {
    const seen = await wallTx(async (tx) => {
      const s = await base(tx, "2099-02-03");
      const first = await attempt(tx, (sp) => sp`insert into app.votes (poll_id, employee_id, candidate_id) values (${s.poll}, ${s.employee}, ${s.candidate})`);
      const second = await attempt(tx, (sp) => sp`insert into app.votes (poll_id, employee_id, candidate_id) values (${s.poll}, ${s.employee}, ${s.candidate})`);
      const [n] = await tx<{ n: number }[]>`select count(*)::int as n from app.votes where poll_id = ${s.poll}`;
      return { first, second, n: n?.n };
    });
    expect(seen).toEqual({ first: "保存した", second: "23505", n: 1 });
  });

  it("別の日の候補には投票できない", async () => {
    const seen = await wallTx(async (tx) => {
      const today = await base(tx, "2099-02-04");
      const other = await base(tx, "2099-02-05");
      return attempt(tx, (sp) => sp`insert into app.votes (poll_id, employee_id, candidate_id) values (${today.poll}, ${today.employee}, ${other.candidate})`);
    });
    expect(seen).toBe("23503");
  });

  it("同じ日の同じ名前は、消した印の無い候補の中で2つ持てない（消した印の候補とは並べられる）", async () => {
    const seen = await wallTx(async (tx) => {
      const s = await base(tx, "2099-02-06");
      const dup = await attempt(tx, (sp) => sp`insert into app.candidates (poll_id, registered_by, name) values (${s.poll}, ${s.employee}, 'そば')`);
      await tx`update app.candidates set status = 'removed', removed_at = now() where id = ${s.candidate}`;
      const afterRemove = await attempt(tx, (sp) => sp`insert into app.candidates (poll_id, registered_by, name) values (${s.poll}, ${s.employee}, 'そば')`);
      return { dup, afterRemove };
    });
    expect(seen).toEqual({ dup: "23505", afterRemove: "保存した" });
  });

  it("候補の名前は1〜50文字で、消した印は status と removed_at がそろう", async () => {
    const seen = await wallTx(async (tx) => {
      const s = await base(tx, "2099-02-07");
      const empty = await attempt(tx, (sp) => sp`insert into app.candidates (poll_id, registered_by, name) values (${s.poll}, ${s.employee}, '')`);
      const fifty = await attempt(tx, (sp) => sp`insert into app.candidates (poll_id, registered_by, name) values (${s.poll}, ${s.employee}, ${"あ".repeat(50)})`);
      const fiftyOne = await attempt(tx, (sp) => sp`insert into app.candidates (poll_id, registered_by, name) values (${s.poll}, ${s.employee}, ${"い".repeat(51)})`);
      const removedNoTime = await attempt(tx, (sp) => sp`update app.candidates set status = 'removed' where id = ${s.candidate}`);
      return { empty, fifty, fiftyOne, removedNoTime };
    });
    expect(seen).toEqual({ empty: "23514", fifty: "保存した", fiftyOne: "23514", removedNoTime: "23514" });
  });

  it("社員の役割は3つ・状態は active と inactive だけ", async () => {
    const seen = await wallTx(async (tx) => {
      const ok = await attempt(tx, (sp) => sp`insert into app.employees (auth_subject, role) values (${crypto.randomUUID()}, 'general_affairs')`);
      const badRole = await attempt(tx, (sp) => sp`insert into app.employees (auth_subject, role) values (${crypto.randomUUID()}, 'admin')`);
      const badStatus = await attempt(tx, (sp) => sp`insert into app.employees (auth_subject, status) values (${crypto.randomUUID()}, 'deleted')`);
      return { ok, badRole, badStatus };
    });
    expect(seen).toEqual({ ok: "保存した", badRole: "23514", badStatus: "23514" });
  });

  it("投票日を消すと、その日の候補と投票も一緒に消え、社員は残る", async () => {
    const seen = await wallTx(async (tx) => {
      const s = await base(tx, "2099-02-08");
      await tx`insert into app.votes (poll_id, employee_id, candidate_id) values (${s.poll}, ${s.employee}, ${s.candidate})`;
      await tx`delete from app.lunch_polls where id = ${s.poll}`;
      const [n] = await tx<{ c: number; v: number; e: number }[]>`
        select (select count(*)::int from app.candidates where poll_id = ${s.poll}) as c,
               (select count(*)::int from app.votes where poll_id = ${s.poll}) as v,
               (select count(*)::int from app.employees where id = ${s.employee}) as e`;
      return n;
    });
    expect(seen).toEqual({ c: 0, v: 0, e: 1 });
  });
});
