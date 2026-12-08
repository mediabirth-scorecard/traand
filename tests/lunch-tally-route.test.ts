import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// 窓口 GET /api/polls/today/tally・GET /api/polls/today を実際に呼ぶ（社員の入口と DB は差しかえる）
const gate = vi.fn();
const tally = vi.fn();
const today = vi.fn();
vi.mock("@/lib/db", () => ({ db: () => ({}) }));
vi.mock("@/lib/lunch/employee", () => ({ employeeForRequest: () => gate() }));
vi.mock("@/lib/lunch/today", () => ({ tallyToday: () => tally(), pollToday: () => today() }));

const { GET: getTally } = await import("@/app/api/polls/today/tally/route");
const { GET: getToday } = await import("@/app/api/polls/today/route");

const actor = { id: "00000000-0000-4000-8000-000000000001", role: "employee", status: "active" };

beforeEach(() => {
  gate.mockReset();
  tally.mockReset();
  today.mockReset();
});

describe("業務ルール8・業務ルール15 集計の窓口", () => {
  it("業務ルール8：受付前・締切済みでも集計を 200 で返し、キャッシュさせない", async () => {
    for (const status of ["pending", "closed"]) {
      gate.mockResolvedValue({ ok: true, employee: actor, created: false });
      tally.mockResolvedValue({ status, counted_at: "2027-01-12T11:45:00+09:00", rows: [{ rank: 1, name: "カレー店", votes: 0 }] });
      const res = await getTally();
      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      expect((await res.json()).status).toBe(status);
    }
  });

  it("業務ルール18：集計の行は名前・得票数・順位だけ（だれが投票したかは返さない）", async () => {
    gate.mockResolvedValue({ ok: true, employee: { ...actor, role: "general_affairs_chief" }, created: false });
    tally.mockResolvedValue({ status: "open", counted_at: "x", rows: [{ rank: 1, name: "カレー店", votes: 5 }] });
    const body = await (await getTally()).json();
    expect(Object.keys(body.rows[0]).sort()).toEqual(["name", "rank", "votes"]);
  });

  it("ログインしていなければ 401 unauthenticated（数えない）", async () => {
    gate.mockResolvedValue({ ok: false, response: NextResponse.json({ error: { code: "unauthenticated", message: "m" } }, { status: 401 }) });
    const res = await getTally();
    expect(res.status).toBe(401);
    expect(tally).not.toHaveBeenCalled();
  });

  it("数えられなかったときは 500 internal_error（中の文は出さない）", async () => {
    gate.mockResolvedValue({ ok: true, employee: actor, created: false });
    tally.mockRejectedValue(new Error("select secret"));
    const res = await getTally();
    expect(res.status).toBe(500);
    const text = JSON.stringify(await res.json());
    expect(text).toContain("internal_error");
    expect(text).not.toContain("secret");
  });
});

describe("今日の投票日の窓口", () => {
  it("業務ルール2：今日の投票日の状態と投票済みかを返す（選んだ候補は返さない）", async () => {
    gate.mockResolvedValue({ ok: true, employee: actor, created: false });
    today.mockResolvedValue({ poll_date: "2027-01-12", status: "open", candidate_count: 3, has_voted: true });
    const res = await getToday();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ poll_date: "2027-01-12", status: "open", candidate_count: 3, has_voted: true });
  });

  it("使えない社員は 403 employee_inactive", async () => {
    gate.mockResolvedValue({ ok: false, response: NextResponse.json({ error: { code: "employee_inactive", message: "m" } }, { status: 403 }) });
    expect((await getToday()).status).toBe(403);
  });
});
