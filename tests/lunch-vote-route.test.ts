import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/lunch/access";
import { apiErrorResponse } from "@/lib/lunch/api-error";
import { ballotNotice, canVoteNow, voteOutcomeOf, VOTE_TEXT } from "@/lib/lunch/ballot";

// 窓口 POST /api/polls/today/votes と POST /api/session を実際に呼ぶ。ログインの入口（employeeForRequest）と
// データベース（db）だけを作り物に差しかえ、投票の確かめと保存は本物の castVote が行う。

const A: Actor = { id: "00000000-0000-4000-8000-00000000000a", role: "employee", status: "active" };
const CURRY = "00000000-0000-4000-8000-0000000000c1";

const gate = vi.hoisted(() => ({ value: null as unknown }));
const store = vi.hoisted(() => ({ voters: new Set<string>(), now: "2027-01-12T10:00:00+09:00" }));

vi.mock("@/lib/lunch/employee", () => ({ employeeForRequest: async () => gate.value }));
vi.mock("@/lib/db", () => {
  const tx = async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.join("?");
    if (text.includes("insert into app.lunch_polls")) return [];
    if (text.includes("from app.lunch_polls")) return [{ id: "p1", poll_date: "2027-01-12", status: "open" }];
    if (text.includes("update app.lunch_polls")) return [{ id: "p1", poll_date: "2027-01-12", status: values[0] }];
    if (text.includes("select id from app.votes")) return store.voters.has(values[1] as string) ? [{ id: "v" }] : [];
    if (text.includes("from app.candidates")) return values[0] === CURRY ? [{ status: "active" }] : [];
    if (text.includes("from app.write_attempts")) return [{ n: 0 }];
    if (text.includes("insert into app.votes")) {
      if (store.voters.has(values[1] as string)) return [];
      store.voters.add(values[1] as string);
      return [{ id: "v-new" }];
    }
    return [];
  };
  return { db: () => ({ begin: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx) }) };
});

const post = (body: unknown) =>
  new Request("http://localhost/api/polls/today/votes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

beforeEach(() => {
  store.voters.clear();
  gate.value = { ok: true, employee: A, created: false };
  vi.useFakeTimers();
  vi.setSystemTime(new Date(store.now));
});

describe("受け入れ条件1・業務ルール4・業務ルール17 POST /api/polls/today/votes", () => {
  it("受け入れ条件1・業務ルール4：1回目は 201 で保存、2回目は 409 already_voted", async () => {
    const { POST } = await import("@/app/api/polls/today/votes/route");
    const first = await POST(post({ candidate_id: CURRY }));
    expect(first.status).toBe(201);
    expect(await first.json()).toEqual({ voted: true });
    const second = await POST(post({ candidate_id: CURRY }));
    expect(second.status).toBe(409);
    expect((await second.json()).error.code).toBe("already_voted");
    expect(store.voters.size).toBe(1);
  });

  it("受け入れ条件1・業務ルール7：11:30:00 の投票は 409 poll_closed で保存されない", async () => {
    vi.setSystemTime(new Date("2027-01-12T11:30:00+09:00"));
    const { POST } = await import("@/app/api/polls/today/votes/route");
    const res = await POST(post({ candidate_id: CURRY }));
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("poll_closed");
    expect(store.voters.size).toBe(0);
  });

  it("業務ルール3：本文の形が違えば 400 invalid_request、ログインしていなければ 401", async () => {
    const { POST } = await import("@/app/api/polls/today/votes/route");
    expect((await POST(post({ candidate_id: "x" }))).status).toBe(400);
    gate.value = { ok: false, response: apiErrorResponse("unauthenticated") };
    expect((await POST(post({ candidate_id: CURRY }))).status).toBe(401);
  });

  it("業務ルール3：使えない（inactive）社員は 403 employee_inactive", async () => {
    gate.value = { ok: false, response: apiErrorResponse("employee_inactive") };
    const { POST } = await import("@/app/api/polls/today/votes/route");
    const res = await POST(post({ candidate_id: CURRY }));
    expect(res.status).toBe(403);
    expect(store.voters.size).toBe(0);
  });
});

describe("業務ルール18 POST /api/session", () => {
  it("業務ルール18：初めては 201、返すのは役割と状態だけ（識別子を返さない）", async () => {
    gate.value = { ok: true, employee: A, created: true };
    const { POST } = await import("@/app/api/session/route");
    const res = await POST();
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ role: "employee", status: "active" });
    gate.value = { ok: true, employee: A, created: false };
    expect((await POST()).status).toBe(200);
  });
});

describe("業務ルール17・業務ルール8 投票の画面に出す結果", () => {
  it("業務ルール17：保存されたら「投票しました」、投票済み・締め切り・受付前を返事から決める", () => {
    expect(VOTE_TEXT.voted).toBe("投票しました");
    expect(voteOutcomeOf(201, null, null)).toEqual({ kind: "voted" });
    expect(voteOutcomeOf(409, "already_voted", null)).toEqual({ kind: "already_voted" });
    expect(voteOutcomeOf(409, "poll_closed", null)).toEqual({ kind: "closed" });
    expect(voteOutcomeOf(409, "poll_not_open", null)).toEqual({ kind: "not_open" });
  });

  it("業務ルール8：受付前・締切済み・投票済みは投票できない表示で、理由を帯に出す", () => {
    expect(canVoteNow("open", false)).toBe(true);
    expect(canVoteNow("pending", false)).toBe(false);
    expect(canVoteNow("closed", false)).toBe(false);
    expect(canVoteNow("open", true)).toBe(false);
    expect(ballotNotice("closed", false)).toBe("投票は締め切りました。");
    expect(ballotNotice("open", true)).toBe("投票済みです。");
    expect(ballotNotice("pending", false)).toBe("受付は9:00からです。");
    expect(ballotNotice("open", false)).toBeNull();
  });
});
