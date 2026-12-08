import { afterAll, describe, expect, it } from "vitest";
import { asUserTx, closeWallDb, hasWallDb, wallTx, type WallTx } from "./helpers/wall-as-user";

// 壁：アクセス記録（app.access_logs）と書き込みの回数（app.write_attempts）は、サーバーだけが読み書きする表。
// ログインした人の役では、自分の行も他人の行も読めない・書けない（TRAAND-DL-008「見られる情報と個人情報」：アクセス記録は画面・窓口から見せない）。

const codeOf = (error: unknown) => (typeof error === "object" && error !== null && "code" in error ? String((error as { code: unknown }).code) : "番号の無い誤り");

/** 読めた行の数か、断られた番号（42501：権限がありません） */
async function readAs(tx: WallTx, user: string, table: "access_logs" | "write_attempts"): Promise<number | string> {
  return asUserTx(tx, user, async (u) =>
    table === "access_logs"
      ? (await u<{ id: string }[]>`select id from app.access_logs`).length
      : (await u<{ id: string }[]>`select id from app.write_attempts`).length,
  ).catch(codeOf);
}

describe.skipIf(!hasWallDb)("業務ルール18：壁 アクセス記録と書き込みの回数はサーバーだけが読む", () => {
  afterAll(closeWallDb);

  it("業務ルール18：ログインした人の役では、別の社員の行も自分の行も見えない（持ち主の役では見える）", async () => {
    const a = crypto.randomUUID();
    const b = crypto.randomUUID();
    const seen = await wallTx(async (tx) => {
      const emp = await tx<{ id: string }[]>`
        insert into app.employees (auth_subject) values (${a}), (${b}) returning id`;
      const ids = emp.map((r) => r.id);
      for (const id of ids) {
        await tx`insert into app.access_logs (employee_id, action) values (${id}, 'vote.create')`;
        await tx`insert into app.write_attempts (employee_id) values (${id})`;
      }
      const ownerLogs = await tx<{ id: string }[]>`select id from app.access_logs where employee_id in ${tx(ids)}`;
      const ownerAttempts = await tx<{ id: string }[]>`select id from app.write_attempts where employee_id in ${tx(ids)}`;
      return {
        owner: [ownerLogs.length, ownerAttempts.length],
        aLogs: await readAs(tx, a, "access_logs"),
        bLogs: await readAs(tx, b, "access_logs"),
        aAttempts: await readAs(tx, a, "write_attempts"),
        bAttempts: await readAs(tx, b, "write_attempts"),
      };
    });
    expect(seen.owner).toEqual([2, 2]);
    for (const v of [seen.aLogs, seen.bLogs, seen.aAttempts, seen.bAttempts]) expect([0, "42501"]).toContain(v);
  });

  it("業務ルール18：ログインした人の役では、アクセス記録を直に書けない", async () => {
    const a = crypto.randomUUID();
    const seen = await wallTx(async (tx) => {
      const [emp] = await tx<{ id: string }[]>`insert into app.employees (auth_subject) values (${a}) returning id`;
      const insert = await asUserTx(tx, a, (u) => u`insert into app.access_logs (employee_id, action) values (${emp!.id}, 'vote.create')`).then(() => "書けた", codeOf);
      const attempt = await asUserTx(tx, a, (u) => u`insert into app.write_attempts (employee_id) values (${emp!.id})`).then(() => "書けた", codeOf);
      return { insert, attempt };
    });
    expect(seen).toEqual({ insert: "42501", attempt: "42501" });
  });
});
