import { describe, expect, it, vi } from "vitest";
import { escapeLike, normalizeQuery, searchEmployees, ADMIN_SEARCH_MAX } from "@/lib/lunch/admin-employees";
import type { Actor } from "@/lib/lunch/access";
import type { Sql } from "@/lib/db";

function fakeSql(rows: unknown[]) {
  const fn = vi.fn((strings: TemplateStringsArray) => {
    void strings;
    return Promise.resolve(rows);
  });
  return fn as unknown as Sql & { mock: { calls: unknown[] } };
}

const chief: Actor = { id: "a", role: "general_affairs_chief", status: "active" };

describe("運営用の管理画面の読み取り", () => {
  it("総務部長以外は何も読まない（権限表：識別子・役割を見られるのは総務部長のみ）", async () => {
    for (const role of ["employee", "general_affairs"] as const) {
      const sql = fakeSql([]);
      expect(await searchEmployees(sql, { id: "b", role, status: "active" })).toBeNull();
      expect(sql.mock.calls.length).toBe(0);
    }
  });

  it("inactive の総務部長も読めない", async () => {
    const sql = fakeSql([]);
    expect(await searchEmployees(sql, { ...chief, status: "inactive" })).toBeNull();
  });

  it("総務部長は識別子・役割・状態を読める", async () => {
    const sql = fakeSql([{ id: "1", auth_subject: "s-1", role: "employee", status: "inactive" }]);
    const rows = await searchEmployees(sql, chief, "s-");
    expect(rows).toEqual([{ id: "1", subject: "s-1", role: "employee", status: "inactive" }]);
  });

  it("検索語は整えて、like の特別な字を字面にする", () => {
    expect(normalizeQuery("  ab ")).toBe("ab");
    expect(normalizeQuery("x".repeat(100)).length).toBe(ADMIN_SEARCH_MAX);
    expect(escapeLike("a%b_c\\")).toBe("a\\%b\\_c\\\\");
  });
});
