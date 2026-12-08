import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/lunch/access";
import { apiErrorResponse } from "@/lib/lunch/api-error";
import { canSubmitCandidate, CANDIDATE_TEXT, createOutcomeOf, localNameError } from "@/lib/lunch/candidate-form";

// 窓口 GET・POST /api/polls/today/candidates を実際に呼ぶ。ログインの入口（employeeForRequest）と
// データベース（db）だけを作り物に差しかえ、確かめと保存は本物の listCandidates・createCandidate が行う。

const A: Actor = { id: "00000000-0000-4000-8000-00000000000a", role: "employee", status: "active" };
const B: Actor = { id: "00000000-0000-4000-8000-00000000000b", role: "employee", status: "active" };
const D: Actor = { id: "00000000-0000-4000-8000-00000000000d", role: "general_affairs_chief", status: "active" };

type Cand = { id: string; name: string; status: "active" | "removed"; registered_by: string; auth_subject: string; has_votes: boolean };

const gate = vi.hoisted(() => ({ value: null as unknown }));
const store = vi.hoisted(() => ({
  poll: "pending" as string,
  cands: [] as Cand[],
  attempts: 0,
  logs: [] as string[],
}));

vi.mock("@/lib/lunch/employee", () => ({ employeeForRequest: async () => gate.value }));
vi.mock("@/lib/db", () => {
  const tx = async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.join("?");
    if (text.includes("insert into app.lunch_polls")) return [];
    if (text.includes("update app.lunch_polls")) {
      store.poll = values[0] as string;
      return [{ id: "p1", poll_date: "2027-01-12", status: values[0] }];
    }
    if (text.includes("from app.lunch_polls")) return [{ id: "p1", poll_date: "2027-01-12", status: store.poll }];
    if (text.includes("insert into app.candidates")) {
      const name = values[2] as string;
      if (store.cands.some((c) => c.status === "active" && c.name === name)) return [];
      const row: Cand = { id: `c${store.cands.length + 1}`, name, status: "active", registered_by: values[1] as string, auth_subject: `sub-${values[1]}`, has_votes: false };
      store.cands.push(row);
      return [{ id: row.id, name }];
    }
    if (text.includes("join app.employees")) return store.cands.map((c) => ({ ...c }));
    if (text.includes("and name =")) return store.cands.filter((c) => c.status === "active" && c.name === values[1]).map((c) => ({ id: c.id }));
    if (text.includes("count(*)::int as n from app.candidates")) return [{ n: store.cands.filter((c) => c.status === "active").length }];
    if (text.includes("from app.write_attempts")) return [{ n: store.attempts }];
    if (text.includes("insert into app.write_attempts")) {
      store.attempts += 1;
      return [];
    }
    if (text.includes("insert into app.access_logs")) {
      store.logs.push(values[1] as string);
      return [];
    }
    if (text.includes("select auth_subject from app.employees")) return [{ auth_subject: `sub-${values[0]}` }];
    return [];
  };
  return { db: () => ({ begin: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx) }) };
});

const post = (body: unknown) =>
  new Request("http://localhost/api/polls/today/candidates", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const at = (time: string) => vi.setSystemTime(new Date(`2027-01-12T${time}+09:00`));
const seed = (name: string, by: Actor, status: "active" | "removed" = "active") =>
  store.cands.push({ id: `s${store.cands.length + 1}`, name, status, registered_by: by.id, auth_subject: `sub-${by.id}`, has_votes: false });

beforeEach(() => {
  store.poll = "pending";
  store.cands = [];
  store.attempts = 0;
  store.logs = [];
  gate.value = { ok: true, employee: A, created: false };
  vi.useFakeTimers();
  at("08:00:00");
});

describe("業務ルール9 候補を登録できる人と時間", () => {
  it("業務ルール9：受付前（pending）の 8:00 に登録すると 201 で保存され、アクセス記録に candidate.create が残る", async () => {
    const { POST } = await import("@/app/api/polls/today/candidates/route");
    const res = await POST(post({ name: "そば店" }));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.candidate).toMatchObject({ name: "そば店", status: "active", mine: true });
    expect(body.candidate.registered_by).toBeUndefined();
    expect(store.cands).toHaveLength(1);
    expect(store.logs).toEqual(["candidate.create"]);
  });

  it("業務ルール9：11:30:00 以降の登録は 409 poll_closed で保存されない", async () => {
    at("11:30:00");
    const { POST } = await import("@/app/api/polls/today/candidates/route");
    const res = await POST(post({ name: "そば店" }));
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("poll_closed");
    expect(store.cands).toHaveLength(0);
    expect(store.logs).toEqual([]);
  });

  it("業務ルール9：ログインしていなければ 401、使えない社員は 403", async () => {
    const { POST } = await import("@/app/api/polls/today/candidates/route");
    gate.value = { ok: false, response: apiErrorResponse("unauthenticated") };
    expect((await POST(post({ name: "そば店" }))).status).toBe(401);
    gate.value = { ok: false, response: apiErrorResponse("employee_inactive") };
    expect((await POST(post({ name: "そば店" }))).status).toBe(403);
    expect(store.cands).toHaveLength(0);
  });
});

describe("業務ルール10 候補の上限", () => {
  it("業務ルール10・業務ルール10 の続き2：使える候補が10件あると11件目は 409 candidate_limit で保存されない", async () => {
    for (let i = 1; i <= 10; i++) seed(`店${i}`, B);
    const { POST } = await import("@/app/api/polls/today/candidates/route");
    const res = await POST(post({ name: "11件目の店" }));
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("candidate_limit");
    expect(store.cands).toHaveLength(10);
  });

  it("業務ルール10 の続き2：そのうち1件に消した印があれば9件として数え、新しい1件を登録できる", async () => {
    for (let i = 1; i <= 9; i++) seed(`店${i}`, B);
    seed("パン店", B, "removed");
    const { POST } = await import("@/app/api/polls/today/candidates/route");
    const res = await POST(post({ name: "定食店" }));
    expect(res.status).toBe(201);
  });
});

describe("業務ルール11 候補の名前", () => {
  it("業務ルール11：同じ日に同じ名前は 409 duplicate_name", async () => {
    seed("カレー店", A);
    gate.value = { ok: true, employee: B, created: false };
    const { POST } = await import("@/app/api/polls/today/candidates/route");
    const res = await POST(post({ name: "カレー店" }));
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("duplicate_name");
    expect(store.cands).toHaveLength(1);
  });

  it("業務ルール11：消した印の付いた候補と同じ名前は登録できる", async () => {
    seed("パン店", A, "removed");
    const { POST } = await import("@/app/api/polls/today/candidates/route");
    expect((await POST(post({ name: "パン店" }))).status).toBe(201);
  });

  it("業務ルール11：0文字・51文字は登録されず、50文字は登録される", async () => {
    const { POST } = await import("@/app/api/polls/today/candidates/route");
    const empty = await POST(post({ name: "" }));
    expect(empty.status).toBe(400);
    expect((await empty.json()).error.code).toBe("invalid_name");
    const long = await POST(post({ name: "あ".repeat(51) }));
    expect((await long.json()).error.code).toBe("invalid_name");
    expect(store.cands).toHaveLength(0);
    expect((await POST(post({ name: "あ".repeat(50) }))).status).toBe(201);
  });

  it("業務ルール11：name が文字列でない本文は 400 invalid_request", async () => {
    const { POST } = await import("@/app/api/polls/today/candidates/route");
    const res = await POST(post("{"));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("invalid_request");
  });
});

describe("業務ルール13・業務ルール18 候補の一覧（GET）", () => {
  it("業務ルール13：消した印の候補は candidates に出さず、登録した本人の removed にだけ出る", async () => {
    seed("カレー店", A);
    seed("パン店", A, "removed");
    seed("そば店", B, "removed");
    const { GET } = await import("@/app/api/polls/today/candidates/route");
    const body = await (await GET()).json();
    expect(body.status).toBe("pending");
    expect(body.candidates.map((c: { name: string }) => c.name)).toEqual(["カレー店"]);
    expect(body.removed.map((c: { name: string }) => c.name)).toEqual(["パン店"]);
  });

  it("業務ルール18：登録者の識別子は総務部長の呼び出しにだけ付き、社員には付かない。得票数は返さない", async () => {
    seed("カレー店", A);
    const { GET } = await import("@/app/api/polls/today/candidates/route");
    const asA = await (await GET()).json();
    expect(asA.candidates[0].registered_by).toBeUndefined();
    expect(asA.candidates[0].votes).toBeUndefined();
    gate.value = { ok: true, employee: D, created: false };
    const asD = await (await GET()).json();
    expect(asD.candidates[0].registered_by).toBe(`sub-${A.id}`);
  });
});

describe("業務ルール9・業務ルール11 S03 候補の登録の画面の結果", () => {
  it("業務ルール11：主ボタンは「候補を登録」、入力が無いと押せず、51文字は画面でも誤りを出す", () => {
    expect(CANDIDATE_TEXT.submit).toBe("候補を登録");
    expect(canSubmitCandidate("", false)).toBe(false);
    expect(canSubmitCandidate("そば店", true)).toBe(false);
    expect(canSubmitCandidate("そば店", false)).toBe(true);
    expect(localNameError("あ".repeat(51))).toBe("1〜50文字で入力してください。");
    expect(localNameError("そば店")).toBeNull();
  });

  it("業務ルール9：201 は登録済み、締め切りの断りは理由を出し、500 は「登録できませんでした」", () => {
    expect(createOutcomeOf(201, null, null)).toEqual({ kind: "created" });
    expect(createOutcomeOf(409, "poll_closed", "投票は締め切りました。")).toEqual({ kind: "rejected", message: "投票は締め切りました。" });
    expect(createOutcomeOf(401, "unauthenticated", "x")).toEqual({ kind: "unauthenticated" });
    expect(createOutcomeOf(500, "internal_error", "x")).toEqual({ kind: "failed" });
  });
});
