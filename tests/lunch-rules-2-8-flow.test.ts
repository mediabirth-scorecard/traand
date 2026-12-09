import { describe, expect, it } from "vitest";
import { decideTallyView, decideVote, type Actor, type PollStatus } from "@/lib/lunch/access";
import { advanceStatus, statusAt } from "@/lib/lunch/poll";
import { tallyOfRows } from "@/lib/lunch/tally";

const at = (hms: string) => new Date(`2027-01-12T${hms}+09:00`);
const emp = (id: string, role: Actor["role"] = "employee"): Actor => ({ id, role, status: "active" });

describe("業務ルール2 投票日の状態の切り替え（9:00 に pending→open、11:30 に open→closed、戻らない）", () => {
  it("業務ルール2：8:59:59 は pending、9:00:00 で open に移る", () => {
    expect(statusAt(at("08:59:59"))).toBe("pending");
    expect(statusAt(at("09:00:00"))).toBe("open");
    expect(advanceStatus("pending", at("09:00:00"))).toBe("open");
    expect(advanceStatus("pending", at("08:59:59"))).toBe("pending");
  });
  it("業務ルール2：11:29:59 は open、11:30:00 で open から closed に移る", () => {
    expect(statusAt(at("11:29:59"))).toBe("open");
    expect(statusAt(at("11:30:00"))).toBe("closed");
    expect(advanceStatus("open", at("11:30:00"))).toBe("closed");
    expect(advanceStatus("open", at("11:29:59"))).toBe("open");
  });
  it("業務ルール2：closed は open にも pending にも戻らない", () => {
    for (const hms of ["00:00:00", "08:30:00", "10:00:00", "11:29:59", "11:45:00"]) {
      expect(advanceStatus("closed", at(hms))).toBe("closed");
    }
    expect(advanceStatus("open", at("08:30:00"))).toBe("open");
  });
});

describe("業務ルール8 受付前・締切済みの投票と集計の閲覧", () => {
  it("業務ルール8：8:30 の投票は pending で断り、11:45 の投票は締切済みで断る", () => {
    expect(decideVote(emp("b"), statusAt(at("08:30:00")), at("08:30:00"), false, { status: "active" })).toEqual({ allowed: false, code: "poll_not_open" });
    expect(decideVote(emp("b"), statusAt(at("11:45:00")), at("11:45:00"), false, { status: "active" })).toEqual({ allowed: false, code: "poll_closed" });
  });
  it("業務ルール8：集計は pending・open・closed のどれでも、どの役割でも見られる", () => {
    for (const hms of ["08:30:00", "10:00:00", "11:45:00"]) {
      const status: PollStatus = statusAt(at(hms));
      expect(["pending", "open", "closed"]).toContain(status);
      for (const role of ["employee", "general_affairs", "general_affairs_chief"] as const) {
        expect(decideTallyView(emp("x", role))).toEqual({ allowed: true });
      }
    }
  });
  it("業務ルール8：8:30 の集計は全候補が0票で表示され、11:45 は最終の集計が見られる", () => {
    const zero = tallyOfRows([
      { name: "カレー店", votes: 0, status: "active" },
      { name: "そば店", votes: 0, status: "active" },
    ]);
    expect(zero.map((r) => r.votes)).toEqual([0, 0]);
    const final = tallyOfRows([
      { name: "カレー店", votes: 5, status: "active" },
      { name: "そば店", votes: 3, status: "active" },
    ]);
    expect(final).toEqual([
      { rank: 1, name: "カレー店", votes: 5 },
      { rank: 2, name: "そば店", votes: 3 },
    ]);
  });
});
