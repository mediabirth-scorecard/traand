import { describe, expect, it } from "vitest";
import type { Sql } from "@/lib/db";
import type { Actor, CandidateStatus, PollStatus } from "@/lib/lunch/access";
import { castVote } from "@/lib/lunch/vote";

// 投票の処理 castVote を実際に呼ぶ。データベースは、castVote が出す問い合わせに答える手元の作り物（1つの投票日）。
// 確かめるのは、サーバーの確認の順・保存する時のサーバーの時刻・1人1票・同時に送ったときの扱い・アクセス記録。

type State = {
  status: PollStatus;
  voters: Set<string>;
  candidates: Map<string, CandidateStatus>;
  logs: string[];
  attempts: number;
  /** 確かめの後、保存の時に同じ社員の行が先に入った（同時に押した）ことにする */
  raceOnInsert?: boolean;
};

const CURRY = "00000000-0000-4000-8000-0000000000c1";
const BREAD = "00000000-0000-4000-8000-0000000000b1";
const A: Actor = { id: "00000000-0000-4000-8000-00000000000a", role: "employee", status: "active" };

function fakeDb(state: State): Sql {
  const tx = async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.join("?");
    if (text.includes("insert into app.lunch_polls")) return [];
    if (text.includes("from app.lunch_polls")) return [{ id: "p1", poll_date: "2027-01-12", status: state.status }];
    if (text.includes("update app.lunch_polls")) {
      state.status = values[0] as PollStatus;
      return [{ id: "p1", poll_date: "2027-01-12", status: state.status }];
    }
    if (text.includes("select id from app.votes")) return state.voters.has(values[1] as string) ? [{ id: "v" }] : [];
    if (text.includes("from app.candidates")) {
      const s = state.candidates.get(values[0] as string);
      return s ? [{ status: s }] : [];
    }
    if (text.includes("from app.employees")) return [];
    if (text.includes("from app.write_attempts")) return [{ n: state.attempts }];
    if (text.includes("insert into app.write_attempts")) {
      state.attempts += 1;
      return [];
    }
    if (text.includes("insert into app.votes")) {
      const who = values[1] as string;
      if (state.raceOnInsert || state.voters.has(who)) return [];
      state.voters.add(who);
      return [{ id: "v-new" }];
    }
    if (text.includes("insert into app.access_logs")) {
      state.logs.push(JSON.stringify(values));
      return [];
    }
    throw new Error(`想定しない問い合わせ：${text}`);
  };
  return { begin: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx) } as unknown as Sql;
}

const fresh = (status: PollStatus = "open"): State => ({
  status,
  voters: new Set(),
  candidates: new Map<string, CandidateStatus>([
    [CURRY, "active"],
    [BREAD, "removed"],
  ]),
  logs: [],
  attempts: 0,
});

/** 2027-01-12 の日本時間 hh:mm:ss */
const at = (hms: string) => () => new Date(`2027-01-12T${hms}+09:00`);

describe("受け入れ条件1・業務ルール4 1人1回だけ投票できる", () => {
  it("受け入れ条件1・業務ルール4・業務ルール6：1回目は保存され、2回目は already_voted で票は1のまま", async () => {
    const s = fresh();
    expect(await castVote(fakeDb(s), A, CURRY, at("10:00:00"))).toEqual({ ok: true });
    expect(await castVote(fakeDb(s), A, CURRY, at("10:05:00"))).toEqual({ ok: false, code: "already_voted" });
    expect(s.voters.size).toBe(1);
    expect(s.logs).toHaveLength(1);
  });

  it("業務ルール4：投票済みは回数の制限に関係なく already_voted（回数を数えない）", async () => {
    const s = fresh();
    s.voters.add(A.id);
    s.attempts = 99;
    expect(await castVote(fakeDb(s), A, CURRY, at("10:00:00"))).toEqual({ ok: false, code: "already_voted" });
    expect(s.attempts).toBe(99);
  });
});

describe("業務ルール5 同時に押したとき", () => {
  it("業務ルール5：確かめの後に同じ社員の票が先に保存されていたら、後の1件は保存されず already_voted", async () => {
    const s = { ...fresh(), raceOnInsert: true };
    expect(await castVote(fakeDb(s), A, CURRY, at("10:00:00"))).toEqual({ ok: false, code: "already_voted" });
    expect(s.logs).toHaveLength(0);
  });
});

describe("受け入れ条件1・業務ルール1・業務ルール7 受付開始と締め切りの瞬間", () => {
  it("業務ルール1・業務ルール2：9:00:00 の投票は、投票日を open に進めて保存される", async () => {
    const s = fresh("pending");
    expect(await castVote(fakeDb(s), A, CURRY, at("09:00:00"))).toEqual({ ok: true });
    expect(s.status).toBe("open");
  });

  it("業務ルール1・業務ルール8：8:59:59・8:30 の投票は poll_not_open で保存されない", async () => {
    for (const t of ["08:59:59", "08:30:00"]) {
      const s = fresh("pending");
      expect(await castVote(fakeDb(s), A, CURRY, at(t))).toEqual({ ok: false, code: "poll_not_open" });
      expect(s.voters.size).toBe(0);
    }
  });

  it("受け入れ条件1・業務ルール7：11:29:59 は保存、11:30:00 と 11:30:01 は poll_closed", async () => {
    expect(await castVote(fakeDb(fresh()), A, CURRY, at("11:29:59"))).toEqual({ ok: true });
    for (const t of ["11:30:00", "11:30:01"]) {
      const s = fresh();
      expect(await castVote(fakeDb(s), A, CURRY, at(t))).toEqual({ ok: false, code: "poll_closed" });
      expect(s.status).toBe("closed");
      expect(s.voters.size).toBe(0);
    }
  });

  it("業務ルール8：締切済み（closed）の投票日には投票できない", async () => {
    expect(await castVote(fakeDb(fresh("closed")), A, CURRY, at("10:00:00"))).toEqual({ ok: false, code: "poll_closed" });
  });
});

describe("業務ルール3 投票を保存するときのサーバーの確認", () => {
  it("業務ルール3：消した印の付いた候補・今日に無い候補は candidate_unavailable", async () => {
    expect(await castVote(fakeDb(fresh()), A, BREAD, at("10:00:00"))).toEqual({ ok: false, code: "candidate_unavailable" });
    const other = "00000000-0000-4000-8000-0000000000ff";
    expect(await castVote(fakeDb(fresh()), A, other, at("10:00:00"))).toEqual({ ok: false, code: "candidate_unavailable" });
  });

  it("業務ルール3：使えない（inactive）社員は employee_inactive", async () => {
    const s = fresh();
    expect(await castVote(fakeDb(s), { ...A, status: "inactive" }, CURRY, at("10:00:00"))).toEqual({ ok: false, code: "employee_inactive" });
    expect(s.voters.size).toBe(0);
  });

  it("業務ルール18：アクセス記録は社員の行の番号・操作・日時だけで、選んだ候補を入れない", async () => {
    const s = fresh();
    await castVote(fakeDb(s), A, CURRY, at("10:00:00"));
    expect(s.logs[0]).toContain("vote.create");
    expect(s.logs[0]).not.toContain(CURRY);
  });

  it("1分に31回目の書き込みは rate_limited で保存しない", async () => {
    const s = { ...fresh(), attempts: 30 };
    expect(await castVote(fakeDb(s), A, CURRY, at("10:00:00"))).toEqual({ ok: false, code: "rate_limited" });
    expect(s.voters.size).toBe(0);
  });
});
