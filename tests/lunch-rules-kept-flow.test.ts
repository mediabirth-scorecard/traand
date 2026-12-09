import { describe, expect, it } from "vitest";
import type { Sql } from "@/lib/db";
import { decideCandidateRemove, decideCandidateRestore, decideVote, type Actor } from "@/lib/lunch/access";
import { removeCandidate } from "@/lib/lunch/candidate-remove";
import { advanceStatus, statusAt } from "@/lib/lunch/poll";
import { isBeforeDeadline, isBeforeOpen, isVotingWindow, jstDateOf } from "@/lib/lunch/schedule";
import { tallyOfRows } from "@/lib/lunch/tally";
import { TALLY_TEXT, tallyView } from "@/lib/lunch/tally-view";

// 業務ルール（TRAAND-DL-008）の行のうち、状態の移り・消した印・消す側の押さえ・時刻の境を、本体の関数を呼んで確かめる。

const jst = (s: string) => new Date(`${s}+09:00`);
const a: Actor = { id: "11111111-1111-4111-8111-111111111111", role: "employee", status: "active" };

describe("業務ルール2 投票日の状態の切り替え", () => {
  it("業務ルール2：9:00 に pending から open、11:30 に open から closed へ移る", () => {
    expect(statusAt(jst("2027-01-12T08:59:59"))).toBe("pending");
    expect(statusAt(jst("2027-01-12T09:00:00"))).toBe("open");
    expect(statusAt(jst("2027-01-12T11:29:59"))).toBe("open");
    expect(statusAt(jst("2027-01-12T11:30:00"))).toBe("closed");
    expect(advanceStatus("pending", jst("2027-01-12T09:00:00"))).toBe("open");
    expect(advanceStatus("open", jst("2027-01-12T11:30:00"))).toBe("closed");
  });

  it("業務ルール2：closed の投票日は open にも pending にも戻らない", () => {
    expect(advanceStatus("closed", jst("2027-01-12T10:00:00"))).toBe("closed");
    expect(advanceStatus("closed", jst("2027-01-12T08:00:00"))).toBe("closed");
    expect(advanceStatus("open", jst("2027-01-12T08:00:00"))).toBe("open");
  });
});

describe("業務ルール1・業務ルール3 の続き1・業務ルール7 の続き1 時刻の境と前日の扱い（日本時間・サーバーの時刻）", () => {
  it("業務ルール1・業務ルール7 の続き1：9:00:00 と 11:30:00 の境はサーバーの日本時間で判定する", () => {
    expect(isBeforeOpen(new Date("2027-01-11T23:59:59Z"))).toBe(true); // 日本時間 8:59:59
    expect(isBeforeOpen(new Date("2027-01-12T00:00:00Z"))).toBe(false); // 日本時間 9:00:00
    expect(isBeforeDeadline(new Date("2027-01-12T02:29:59Z"))).toBe(true); // 日本時間 11:29:59
    expect(isBeforeDeadline(new Date("2027-01-12T02:30:00Z"))).toBe(false); // 日本時間 11:30:00
    expect(jstDateOf(new Date("2027-01-11T15:00:00Z"))).toBe("2027-01-12");
  });

  it("業務ルール3 の続き1・業務ルール1：投票日の前日以前には投票できない", () => {
    expect(isVotingWindow("2027-01-12", jst("2027-01-11T10:00:00"))).toBe(false);
    expect(isVotingWindow("2027-01-12", jst("2027-01-10T09:30:00"))).toBe(false);
    expect(isVotingWindow("2027-01-12", jst("2027-01-12T10:00:00"))).toBe(true);
  });
});

describe("業務ルール13 候補を消せる条件と戻せる期間", () => {
  it("業務ルール13：消した印の付いた候補は集計に出さず、戻すと再び出る", () => {
    const removed = tallyOfRows([
      { name: "カレー店", votes: 2, status: "active" },
      { name: "パン店", votes: 0, status: "removed" },
    ]);
    expect(removed.map((r) => r.name)).toEqual(["カレー店"]);
    const restored = tallyOfRows([
      { name: "カレー店", votes: 2, status: "active" },
      { name: "パン店", votes: 0, status: "active" },
    ]);
    expect(restored.map((r) => [r.rank, r.name, r.votes])).toEqual([[1, "カレー店", 2], [2, "パン店", 0]]);
  });

  it("業務ルール13：消した印の付いた候補へは投票できない、0票なら消せる、11:30 を過ぎたら戻せない", () => {
    expect(decideVote(a, "open", jst("2027-01-12T10:00:00"), false, { status: "removed" })).toEqual({ allowed: false, code: "candidate_unavailable" });
    const fresh = { registeredBy: a.id, status: "active" as const, hasVotes: false };
    expect(decideCandidateRemove(a, fresh, "open", jst("2027-01-12T09:30:00"))).toEqual({ allowed: true });
    const gone = { registeredBy: a.id, status: "removed" as const, hasVotes: false };
    expect(decideCandidateRestore(a, gone, "open", jst("2027-01-12T11:30:00"))).toEqual({ allowed: false, code: "poll_closed" });
  });
});

describe("業務ルール8 受付前・締切済みの投票と集計の閲覧", () => {
  it("業務ルール8：8:30 に集計を開くと全候補が0票で、「まだ投票がありません」の場合になる", () => {
    const view = tallyView(tallyOfRows([
      { name: "カレー店", votes: 0, status: "active" },
      { name: "そば店", votes: 0, status: "active" },
    ]));
    expect(view.noVotes).toBe(true);
    expect(view.lines.every((l) => l.votes === "0票" && l.rank === "")).toBe(true);
    expect(TALLY_TEXT.noVotes).toBe("まだ投票がありません");
  });
});

/** 窓口の処理が送る文を見て答える作り物のトランザクション（行の押さえの順を記録する） */
function fakeSql(opts: { voteFirst: boolean }) {
  const seen: string[] = [];
  const tx = (strings: TemplateStringsArray) => {
    const q = strings.join("?");
    seen.push(q.replace(/\s+/g, " ").trim());
    if (q.includes("from app.lunch_polls")) return Promise.resolve([{ id: "p1", poll_date: "2027-01-12", status: "open" }]);
    if (q.includes("for update of c")) {
      return Promise.resolve([{ id: "c1", name: "パン店", status: "active", registered_by: a.id, auth_subject: "s", has_votes: false }]);
    }
    if (q.includes("from app.write_attempts")) return Promise.resolve([{ n: 0 }]);
    if (q.includes("update app.candidates")) return Promise.resolve(opts.voteFirst ? [] : [{ id: "c1" }]);
    if (q.includes("select id from app.votes")) return Promise.resolve(opts.voteFirst ? [{ id: "v1" }] : []);
    return Promise.resolve([]);
  };
  const sql = { begin: (cb: (t: typeof tx) => unknown) => cb(tx) } as unknown as Sql;
  return { sql, seen };
}

describe("業務ルール14 消す操作と投票が同時のとき", () => {
  const clock = () => jst("2027-01-12T10:00:00");

  it("業務ルール14：投票が先に保存されたら、消す側は印を付けず candidate_has_votes で断る", async () => {
    const { sql, seen } = fakeSql({ voteFirst: true });
    expect(await removeCandidate(sql, a, "c1", clock)).toEqual({ ok: false, code: "candidate_has_votes" });
    expect(seen.some((q) => q.includes("insert into app.access_logs"))).toBe(false);
  });

  it("業務ルール14：消す側は投票日の行と候補の行を for update で押さえてから、投票が無いときだけ印を付ける", async () => {
    const { sql, seen } = fakeSql({ voteFirst: false });
    const out = await removeCandidate(sql, a, "c1", clock);
    expect(out).toMatchObject({ ok: true, candidate: { id: "c1", status: "removed" } });
    const pollLock = seen.findIndex((q) => q.includes("from app.lunch_polls") && q.includes("for update"));
    const candLock = seen.findIndex((q) => q.includes("for update of c"));
    const update = seen.findIndex((q) => q.includes("update app.candidates") && q.includes("not exists"));
    expect(pollLock).toBeGreaterThanOrEqual(0);
    expect(candLock).toBeGreaterThan(pollLock);
    expect(update).toBeGreaterThan(candLock);
  });
});
