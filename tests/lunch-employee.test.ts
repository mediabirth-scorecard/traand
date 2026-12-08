import { describe, expect, it, vi } from "vitest";

vi.mock("@/forma/modules/login", () => ({ currentUser: vi.fn(async () => null) }));
vi.mock("@/lib/db", () => ({ db: vi.fn(() => { throw new Error("db must not be used in tests"); }) }));

import type { Sql } from "@/lib/db";
import { employeeForRequest, ensureEmployee } from "@/lib/lunch/employee";

// ログインと権限：社内の認証を通った人を社員の行に結び、401・403 を窓口の入口で返すことを確かめる
type Row = { id: string; role: string; status: string };

function fakeSql(initial: Record<string, Row> = {}) {
  const rows = new Map<string, Row>(Object.entries(initial));
  const calls: string[] = [];
  let seq = 0;
  const fn = async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.join("?").trim();
    calls.push([text, ...values.map(String)].join(" | "));
    const subject = String(values[0]);
    if (text.startsWith("insert into app.employees")) {
      if (rows.has(subject)) return [];
      seq += 1;
      const row = { id: `emp-${seq}`, role: "employee", status: "active" };
      rows.set(subject, row);
      return [row];
    }
    if (text.startsWith("select id, role, status from app.employees")) {
      const row = rows.get(subject);
      return row ? [row] : [];
    }
    throw new Error(`unexpected query: ${text}`);
  };
  return { sql: fn as unknown as Sql, rows, calls };
}

const user = (id: string) => async () => ({ id, email: `${id}@example.com` });

describe("ensureEmployee（初めてのアクセスで社員の行を作る）", () => {
  it("初めての人は employee・active で作り、2回目は同じ行を返す", async () => {
    const { sql, rows } = fakeSql();
    const first = await ensureEmployee(sql, "sub-1");
    expect(first).toEqual({ employee: { id: "emp-1", role: "employee", status: "active" }, created: true });
    const second = await ensureEmployee(sql, "sub-1");
    expect(second).toEqual({ employee: { id: "emp-1", role: "employee", status: "active" }, created: false });
    expect(rows.size).toBe(1);
  });

  it("既にある行の役割・状態は書き換えない", async () => {
    const { sql } = fakeSql({ "sub-chief": { id: "emp-9", role: "general_affairs_chief", status: "active" } });
    const got = await ensureEmployee(sql, "sub-chief");
    expect(got.employee).toEqual({ id: "emp-9", role: "general_affairs_chief", status: "active" });
    expect(got.created).toBe(false);
  });

  it("知らない役割の値は、いちばん狭い employee として扱う", async () => {
    const { sql } = fakeSql({ "sub-x": { id: "emp-3", role: "admin", status: "active" } });
    expect((await ensureEmployee(sql, "sub-x")).employee.role).toBe("employee");
  });

  it("名前・メールはデータベースに渡さない", async () => {
    const { sql, calls } = fakeSql();
    await employeeForRequest({ currentUser: user("sub-mail"), sql });
    expect(calls.join("\n")).not.toContain("@example.com");
  });
});

describe("employeeForRequest（社員の窓口の入口）", () => {
  it("ログインしていなければ 401 unauthenticated で、データベースを読まない", async () => {
    const { sql, calls } = fakeSql();
    const gate = await employeeForRequest({ currentUser: async () => null, sql });
    expect(gate.ok).toBe(false);
    if (gate.ok) return;
    expect(gate.response.status).toBe(401);
    expect(gate.response.headers.get("Cache-Control")).toBe("no-store");
    expect(await gate.response.json()).toEqual({ error: { code: "unauthenticated", message: "ログインしてください。" } });
    expect(calls).toHaveLength(0);
  });

  it("inactive の社員は役割にかかわらず 403 employee_inactive", async () => {
    for (const role of ["employee", "general_affairs", "general_affairs_chief"]) {
      const { sql } = fakeSql({ "sub-off": { id: "emp-5", role, status: "inactive" } });
      const gate = await employeeForRequest({ currentUser: user("sub-off"), sql });
      expect(gate.ok).toBe(false);
      if (gate.ok) continue;
      expect(gate.response.status).toBe(403);
      const body = (await gate.response.json()) as { error: { code: string } };
      expect(body.error.code).toBe("employee_inactive");
    }
  });

  it("active の社員は行の番号・役割・状態だけを返す（メールは返さない）", async () => {
    const { sql } = fakeSql({ "sub-ga": { id: "emp-7", role: "general_affairs", status: "active" } });
    const gate = await employeeForRequest({ currentUser: user("sub-ga"), sql });
    expect(gate).toEqual({ ok: true, employee: { id: "emp-7", role: "general_affairs", status: "active" }, created: false });
  });

  it("初めての人は社員の行を作って通す", async () => {
    const { sql } = fakeSql();
    const gate = await employeeForRequest({ currentUser: user("sub-new"), sql });
    expect(gate).toEqual({ ok: true, employee: { id: "emp-1", role: "employee", status: "active" }, created: true });
  });
});
