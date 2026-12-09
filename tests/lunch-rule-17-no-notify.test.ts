import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/lunch/access";
import { VoteNotices } from "@/components/lunch/VoteNotices";

// 業務ルール17：投票が保存されても、メール・チャットの送信も通知の書き込みもしない。結果は画面の表示だけ。

const A: Actor = { id: "00000000-0000-4000-8000-00000000000a", role: "employee", status: "active" };
const CURRY = "00000000-0000-4000-8000-0000000000c1";

const gate = vi.hoisted(() => ({ value: null as unknown }));
const seen = vi.hoisted(() => ({ sql: [] as string[], voted: false }));

vi.mock("@/lib/lunch/employee", () => ({ employeeForRequest: async () => gate.value }));
vi.mock("@/lib/db", () => {
  const tx = async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.join("?");
    seen.sql.push(text);
    if (text.includes("insert into app.lunch_polls")) return [];
    if (text.includes("from app.lunch_polls")) return [{ id: "p1", poll_date: "2027-01-12", status: "open" }];
    if (text.includes("select id from app.votes")) return seen.voted ? [{ id: "v" }] : [];
    if (text.includes("from app.candidates")) return values[0] === CURRY ? [{ status: "active" }] : [];
    if (text.includes("from app.write_attempts")) return [{ n: 0 }];
    if (text.includes("insert into app.votes")) {
      seen.voted = true;
      return [{ id: "v-new" }];
    }
    return [];
  };
  return { db: () => ({ begin: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx) }) };
});

beforeEach(() => {
  seen.sql = [];
  seen.voted = false;
  gate.value = { ok: true, employee: A, created: false };
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-12T10:00:00+09:00"));
});

describe("業務ルール17 知らせ：メールやチャットへ通知しない", () => {
  it("業務ルール17：投票が保存されても外へ送らず、通知の表にも書かない（画面の「投票しました」だけ）", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const { POST } = await import("@/app/api/polls/today/votes/route");
    const res = await POST(
      new Request("http://localhost/api/polls/today/votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidate_id: CURRY }),
      }),
    );
    expect(res.status).toBe(201);
    expect(seen.voted).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(seen.sql.some((s) => s.includes("notifications"))).toBe(false);
    const html = renderToStaticMarkup(createElement(VoteNotices, { status: "open", hasVoted: true, done: true, error: null }));
    expect(html).toContain("投票しました");
    vi.unstubAllGlobals();
  });

  it("業務ルール17：11:30 になると画面の状態表示が「締切済み」に変わるだけで、通知は送らない", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const open = renderToStaticMarkup(createElement(VoteNotices, { status: "open", hasVoted: false, done: false, error: null }));
    const closed = renderToStaticMarkup(createElement(VoteNotices, { status: "closed", hasVoted: false, done: false, error: null }));
    expect(open).toContain("受付中");
    expect(closed).toContain("締切済み");
    expect(closed).not.toContain("受付中");
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
