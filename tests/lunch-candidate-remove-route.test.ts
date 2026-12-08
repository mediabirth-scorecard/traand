import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/lunch/access";
import { apiErrorResponse } from "@/lib/lunch/api-error";
import { afterRemove, afterRestore, manageOutcomeOf, removePath, restorePath } from "@/lib/lunch/candidate-manage";

// 窓口 DELETE /api/candidates/{id}・POST /api/candidates/{id}:restore を実際に呼ぶ。ログインの入口（employeeForRequest）と
// データベース（db）だけを作り物に差しかえ、確かめと保存は本物の removeCandidate・restoreCandidate が行う。

const A: Actor = { id: "00000000-0000-4000-8000-00000000000a", role: "employee", status: "active" };
const B: Actor = { id: "00000000-0000-4000-8000-00000000000b", role: "employee", status: "active" };
const C: Actor = { id: "00000000-0000-4000-8000-00000000000c", role: "general_affairs", status: "active" };
const D: Actor = { id: "00000000-0000-4000-8000-00000000000d", role: "general_affairs_chief", status: "active" };

type Cand = { id: string; name: string; status: "active" | "removed"; registered_by: string; auth_subject: string; has_votes: boolean };

const gate = vi.hoisted(() => ({ value: null as unknown }));
const store = vi.hoisted(() => ({ poll: "pending" as string, cands: [] as Cand[], attempts: 0, logs: [] as string[] }));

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
    if (text.includes("for update of c")) return store.cands.filter((c) => c.id === values[0]).map((c) => ({ ...c }));
    if (text.includes("set status = 'removed'")) {
      const c = store.cands.find((x) => x.id === values[1] && x.status === "active");
      if (!c) return [];
      c.status = "removed";
      return [{ id: c.id }];
    }
    if (text.includes("set status = 'active'")) {
      const c = store.cands.find((x) => x.id === values[0] && x.status === "removed");
      if (!c) return [];
      c.status = "active";
      return [{ id: c.id }];
    }
    if (text.includes("count(*)::int as n from app.candidates")) return [{ n: store.cands.filter((c) => c.status === "active").length }];
    if (text.includes("and name =")) return store.cands.filter((c) => c.status === "active" && c.name === values[1]).map((c) => ({ id: c.id }));
    if (text.includes("from app.write_attempts")) return [{ n: store.attempts }];
    if (text.includes("insert into app.write_attempts")) {
      store.attempts += 1;
      return [];
    }
    if (text.includes("insert into app.access_logs")) {
      store.logs.push(values[1] as string);
      return [];
    }
    return [];
  };
  return { db: () => ({ begin: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx) }) };
});

const ID = (n: number) => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`;
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const req = (method: string) => new Request("http://localhost/api/candidates/x", { method });
const at = (time: string) => vi.setSystemTime(new Date(`2027-01-12T${time}+09:00`));
const as = (actor: Actor) => (gate.value = { ok: true, employee: actor, created: false });
const seed = (name: string, by: Actor, status: "active" | "removed" = "active", hasVotes = false) => {
  const id = ID(store.cands.length + 1);
  store.cands.push({ id, name, status, registered_by: by.id, auth_subject: `sub-${by.id}`, has_votes: hasVotes });
  return id;
};
async function del(id: string) {
  const { DELETE } = await import("@/app/api/candidates/[id]/route");
  return DELETE(req("DELETE"), ctx(id));
}
async function restore(id: string) {
  const { POST } = await import("@/app/api/candidates/[id]/route");
  return POST(req("POST"), ctx(id));
}
const codeOf = async (res: Response) => (await res.json()).error.code;

beforeEach(() => {
  store.poll = "pending";
  store.cands = [];
  store.attempts = 0;
  store.logs = [];
  as(A);
  vi.useFakeTimers();
  at("09:30:00");
});

describe("業務ルール12 候補を消す・戻せる人", () => {
  it("業務ルール12：登録した本人が0票の 9:30 に消すと 200 で消した印が付き、アクセス記録に candidate.remove が残る", async () => {
    const id = seed("そば店", A);
    const res = await del(id);
    expect(res.status).toBe(200);
    expect((await res.json()).candidate).toMatchObject({ id, status: "removed", mine: true, can_restore: true });
    expect(store.cands[0].status).toBe("removed");
    expect(store.logs).toEqual(["candidate.remove"]);
  });

  it("業務ルール12：ほかの社員・総務部は 403 forbidden で消せず、総務部長は消せる", async () => {
    const id = seed("そば店", A);
    as(B);
    expect(await codeOf(await del(id))).toBe("forbidden");
    as(C);
    const byC = await del(id);
    expect(byC.status).toBe(403);
    expect(store.cands[0].status).toBe("active");
    as(D);
    const byD = await del(id);
    expect(byD.status).toBe(200);
    expect((await byD.json()).candidate.registered_by).toBe(`sub-${A.id}`);
    expect(store.cands[0].status).toBe("removed");
  });

  it("業務ルール12：ほかの社員は戻せず、総務部長は戻せる", async () => {
    const id = seed("パン店", A, "removed");
    as(B);
    expect(await codeOf(await restore(`${id}:restore`))).toBe("forbidden");
    as(D);
    expect((await restore(`${id}:restore`)).status).toBe(200);
    expect(store.cands[0].status).toBe("active");
  });
});

describe("業務ルール13 候補を消せる条件と戻せる期間", () => {
  it("業務ルール13：1票ある候補は 409 candidate_has_votes で消せない", async () => {
    const id = seed("カレー店", A, "active", true);
    const res = await del(id);
    expect(res.status).toBe(409);
    expect(await codeOf(res)).toBe("candidate_has_votes");
    expect(store.cands[0].status).toBe("active");
    expect(store.logs).toEqual([]);
  });

  it("業務ルール13：消した候補を 11:00 に戻すと 200 で使える候補に戻り、candidate.restore が残る", async () => {
    const id = seed("パン店", A, "removed");
    at("11:00:00");
    const res = await restore(`${id}:restore`);
    expect(res.status).toBe(200);
    expect((await res.json()).candidate).toMatchObject({ id, status: "active", can_remove: true });
    expect(store.logs).toEqual(["candidate.restore"]);
  });

  it("業務ルール13：11:30 を過ぎると戻せず消せない（409 poll_closed）", async () => {
    const removed = seed("パン店", A, "removed");
    const active = seed("そば店", A);
    at("11:30:00");
    expect(await codeOf(await restore(`${removed}:restore`))).toBe("poll_closed");
    expect(await codeOf(await del(active))).toBe("poll_closed");
    expect(store.cands.map((c) => c.status)).toEqual(["removed", "active"]);
  });

  it("業務ルール13：既に消した候補を消すと candidate_not_active、使える候補を戻すと candidate_not_removed", async () => {
    const removed = seed("パン店", A, "removed");
    const active = seed("そば店", A);
    expect(await codeOf(await del(removed))).toBe("candidate_not_active");
    expect(await codeOf(await restore(`${active}:restore`))).toBe("candidate_not_removed");
  });
});

describe("業務ルール14 消す操作と投票が同時のとき", () => {
  it("業務ルール14：投票が先に保存された候補は、候補の行を押さえた確かめで消せない", async () => {
    const id = seed("パン店", A, "active", true);
    expect(await codeOf(await del(id))).toBe("candidate_has_votes");
    expect(store.cands[0].status).toBe("active");
  });
});

describe("業務ルール10・業務ルール11 戻すときの上限と同名", () => {
  it("業務ルール10：使える候補が10件あると戻せない（409 candidate_limit）", async () => {
    const id = seed("パン店", A, "removed");
    for (let i = 1; i <= 10; i++) seed(`店${i}`, B);
    expect(await codeOf(await restore(`${id}:restore`))).toBe("candidate_limit");
    expect(store.cands[0].status).toBe("removed");
  });

  it("業務ルール11：同じ名前の使える候補があると戻せない（409 duplicate_name）", async () => {
    const id = seed("パン店", A, "removed");
    seed("パン店", B);
    expect(await codeOf(await restore(`${id}:restore`))).toBe("duplicate_name");
  });
});

describe("業務ルール12 道の形とログイン", () => {
  it("業務ルール12：:restore の付いた DELETE と uuid でない id は 400、:restore の無い POST と知らない id は 404", async () => {
    const id = seed("そば店", A);
    expect((await del(`${id}:restore`)).status).toBe(400);
    expect((await del("abc")).status).toBe(400);
    expect((await restore(id)).status).toBe(404);
    expect(await codeOf(await del(ID(99)))).toBe("not_found");
    expect(store.cands[0].status).toBe("active");
  });

  it("業務ルール12：ログインしていなければ 401、使えない社員は 403", async () => {
    const id = seed("そば店", A);
    gate.value = { ok: false, response: apiErrorResponse("unauthenticated") };
    expect((await del(id)).status).toBe(401);
    gate.value = { ok: false, response: apiErrorResponse("employee_inactive") };
    expect((await restore(`${id}:restore`)).status).toBe(403);
    expect(store.cands[0].status).toBe("active");
  });
});

describe("業務ルール13 S01 の候補の行の消す・戻す", () => {
  const item = (id: string, name: string) => ({ id, name, status: "active" as const, mine: true, can_remove: true, can_restore: false });

  it("業務ルール13：消すと選択肢から外れ、戻すと元の順で選択肢に戻る", () => {
    const lists = { candidates: [item("1", "カレー店"), item("2", "パン店"), item("3", "そば店")], removed: [] };
    const removed = afterRemove(lists, "2");
    expect(removed.candidates.map((c) => c.name)).toEqual(["カレー店", "そば店"]);
    expect(removed.removed[0]).toMatchObject({ id: "2", status: "removed", can_restore: true });
    const back = afterRestore(removed, "2", ["1", "2", "3"]);
    expect(back.candidates.map((c) => c.name)).toEqual(["カレー店", "パン店", "そば店"]);
    expect(back.removed).toEqual([]);
  });

  it("業務ルール13：窓口の道と返事の扱い（断りは窓口の文をそのまま出す）", () => {
    expect(removePath("x")).toBe("/api/candidates/x");
    expect(restorePath("x")).toBe("/api/candidates/x:restore");
    expect(manageOutcomeOf(200, null, null)).toEqual({ kind: "done" });
    expect(manageOutcomeOf(401, "unauthenticated", "x")).toEqual({ kind: "unauthenticated" });
    expect(manageOutcomeOf(409, "candidate_has_votes", "投票が付いた候補は消せません。")).toEqual({
      kind: "rejected",
      message: "投票が付いた候補は消せません。",
    });
  });
});
