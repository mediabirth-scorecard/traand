import { describe, expect, it, vi } from "vitest";
import { canViewAccessLogs, type Actor } from "@/lib/lunch/access";
import { listAccessLogs } from "@/lib/lunch/admin-employees";
import type { Sql } from "@/lib/db";

function fakeSql(rows: unknown[]) {
  const fn = vi.fn((strings: TemplateStringsArray) => {
    void strings;
    return Promise.resolve(rows);
  });
  return fn as unknown as Sql & { mock: { calls: unknown[] } };
}

const chief: Actor = { id: "d", role: "general_affairs_chief", status: "active" };

describe("業務ルール18 アクセス記録を見られるのは総務部長のみ", () => {
  it("業務ルール18：canViewAccessLogs は active の総務部長だけ true", () => {
    expect(canViewAccessLogs(chief)).toBe(true);
    expect(canViewAccessLogs({ ...chief, status: "inactive" })).toBe(false);
    expect(canViewAccessLogs({ id: "b", role: "employee", status: "active" })).toBe(false);
    expect(canViewAccessLogs({ id: "c", role: "general_affairs", status: "active" })).toBe(false);
  });

  it("業務ルール18：社員・総務部・inactive の総務部長は listAccessLogs で何も読まない", async () => {
    const others: Actor[] = [
      { id: "b", role: "employee", status: "active" },
      { id: "c", role: "general_affairs", status: "active" },
      { ...chief, status: "inactive" },
    ];
    for (const actor of others) {
      const sql = fakeSql([{ id: "1", employee_id: "e", action: "vote", created_at: "2027-01-12T01:00:00Z" }]);
      expect(await listAccessLogs(sql, actor)).toBeNull();
      expect(sql.mock.calls.length).toBe(0);
    }
  });

  it("業務ルール18：総務部長はアクセス記録を読める", async () => {
    const sql = fakeSql([{ id: "1", employee_id: "e", action: "vote", created_at: "2027-01-12T01:00:00Z" }]);
    expect(await listAccessLogs(sql, chief)).toEqual([
      { id: "1", employeeId: "e", action: "vote", createdAt: "2027-01-12T01:00:00.000Z" },
    ]);
    expect(sql.mock.calls.length).toBe(1);
  });
});
