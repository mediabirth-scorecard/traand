import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { randomBytes } from "node:crypto";

// 定時の窓口 GET /api/cron/poll-transition・GET /api/cron/purge（と時間割の口 /api/system/…）を実際に呼ぶ（DB の処理は差しかえる）
const transition = vi.fn();
const purge = vi.fn();
vi.mock("@/lib/db", () => ({ db: () => ({}) }));
vi.mock("@/lib/lunch/cron", () => ({ transitionPolls: () => transition(), purgeExpired: () => purge() }));

const { GET: getTransition } = await import("@/app/api/cron/poll-transition/route");
const { GET: getPurge } = await import("@/app/api/cron/purge/route");
const { GET: systemTransition } = await import("@/app/api/system/poll-transition/route");
const { GET: systemPurge } = await import("@/app/api/system/purge/route");

// 試験のたびに作る使い捨ての値（ファイルに秘密らしい字面を書かない）
const cronKey = randomBytes(24).toString("hex");
const wrongKey = randomBytes(24).toString("hex");
const call = (path: string, auth?: string) =>
  new NextRequest(`http://localhost${path}`, { headers: auth ? { authorization: auth } : {} });

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", cronKey);
  transition.mockReset();
  purge.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe("業務ルール2 投票日の状態の切り替え：GET /api/cron/poll-transition", () => {
  it("業務ルール2：CRON_SECRET が合えば進めた後の状態を 200 で返す", async () => {
    transition.mockResolvedValue({ poll_date: "2027-01-12", status: "open", changed: true });
    const res = await getTransition(call("/api/cron/poll-transition", `Bearer ${cronKey}`));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ poll_date: "2027-01-12", status: "open", changed: true });
  });

  it("業務ルール2：秘密が無い・違う・社員の Cookie だけのときは 401 cron_unauthorized で何も変えない", async () => {
    for (const auth of [undefined, `Bearer ${wrongKey}`, cronKey]) {
      const res = await getTransition(call("/api/cron/poll-transition", auth));
      expect(res.status).toBe(401);
      expect((await res.json()).error.code).toBe("cron_unauthorized");
    }
    const cookieOnly = new NextRequest("http://localhost/api/cron/poll-transition", { headers: { cookie: "sb-access-token=x" } });
    expect((await getTransition(cookieOnly)).status).toBe(401);
    expect(transition).not.toHaveBeenCalled();
  });

  it("業務ルール2：時間割の口 /api/system/poll-transition も同じ確かめと中身で動く", async () => {
    transition.mockResolvedValue({ poll_date: "2027-01-12", status: "closed", changed: true });
    expect((await systemTransition(call("/api/system/poll-transition"))).status).toBe(401);
    const res = await systemTransition(call("/api/system/poll-transition", `Bearer ${cronKey}`));
    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe("closed");
  });

  it("失敗したときは 500 internal_error（中の文は出さない）", async () => {
    transition.mockRejectedValue(new Error("update secret"));
    const res = await getTransition(call("/api/cron/poll-transition", `Bearer ${cronKey}`));
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secret");
  });
});

describe("業務ルール19 保存期間：GET /api/cron/purge", () => {
  it("業務ルール19：CRON_SECRET が合えば消した数だけを返す", async () => {
    purge.mockResolvedValue({ polls: 1, candidates: 3, votes: 5, access_logs: 7 });
    const res = await getPurge(call("/api/cron/purge", `Bearer ${cronKey}`));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ polls: 1, candidates: 3, votes: 5, access_logs: 7 });
  });

  it("業務ルール19：秘密が合わないときは 401 で何も消さない（時間割の口も同じ）", async () => {
    expect((await getPurge(call("/api/cron/purge", `Bearer ${wrongKey}`))).status).toBe(401);
    expect((await systemPurge(call("/api/system/purge"))).status).toBe(401);
    expect(purge).not.toHaveBeenCalled();
  });

  it("業務ルール19：秘密が置かれていないときは、どの呼び出しも受けない", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await getPurge(call("/api/cron/purge", "Bearer "))).status).toBe(401);
    expect(purge).not.toHaveBeenCalled();
  });
});
