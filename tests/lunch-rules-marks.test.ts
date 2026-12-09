import { describe, expect, it } from "vitest";
import {
  canViewAccessLogs,
  canViewIdentities,
  canViewVoteChoices,
  decideCandidateRemove,
  decideCandidateRestore,
  decideVote,
  type Actor,
} from "@/lib/lunch/access";
import { isValidCandidateName } from "@/lib/lunch/candidates-name";
import { isBeforeDeadline, isVotingWindow } from "@/lib/lunch/schedule";
import { tallyOfRows } from "@/lib/lunch/tally";

const at = (hms: string) => new Date(`2027-01-12T${hms}+09:00`);
const emp = (id: string, role: Actor["role"] = "employee", status: Actor["status"] = "active"): Actor => ({ id, role, status });
const cand = { registeredBy: "a", status: "active" as const, hasVotes: false };

describe("業務ルール3 業務ルール7 投票を保存する確認と締め切りの瞬間（サーバーの時刻）", () => {
  it("業務ルール3：4つの確認がすべて通ったときだけ許す", () => {
    expect(decideVote(emp("a"), "open", at("10:00:00"), false, { status: "active" }).allowed).toBe(true);
    expect(decideVote(emp("b"), "pending", at("08:30:00"), false, { status: "active" })).toEqual({ allowed: false, code: "poll_not_open" });
    expect(decideVote(emp("b"), "open", at("11:30:00"), false, { status: "active" })).toEqual({ allowed: false, code: "poll_closed" });
    expect(decideVote(emp("b"), "open", at("10:00:00"), false, { status: "removed" })).toEqual({ allowed: false, code: "candidate_unavailable" });
    expect(decideVote(emp("c", "employee", "inactive"), "open", at("10:00:00"), false, { status: "active" }).allowed).toBe(false);
  });
  it("業務ルール7：11:29:59 は通り 11:30:00 以降は通らない（どの行にも属さない文：期限の判定）", () => {
    expect(isBeforeDeadline(at("11:29:59"))).toBe(true);
    expect(isBeforeDeadline(at("11:30:00"))).toBe(false);
    expect(isVotingWindow("2027-01-12", at("09:00:00"))).toBe(true);
    expect(isVotingWindow("2027-01-12", at("08:59:59"))).toBe(false);
  });
});

describe("業務ルール6 業務ルール4 票は変えられない", () => {
  it("業務ルール6：2回目の投票は already_voted で断る", () => {
    expect(decideVote(emp("a"), "open", at("10:30:00"), true, { status: "active" })).toEqual({ allowed: false, code: "already_voted" });
  });
});

describe("業務ルール11 候補の名前", () => {
  it("業務ルール11：1〜50文字だけ有効", () => {
    expect(isValidCandidateName("")).toBe(false);
    expect(isValidCandidateName("カレー店")).toBe(true);
    expect(isValidCandidateName("あ".repeat(50))).toBe(true);
    expect(isValidCandidateName("あ".repeat(51))).toBe(false);
  });
});

describe("業務ルール12 業務ルール13 候補を消す・戻す", () => {
  it("業務ルール12：本人と総務部長だけが消せる。総務部と他の社員は消せない", () => {
    expect(decideCandidateRemove(emp("a"), cand, "open", at("09:30:00")).allowed).toBe(true);
    expect(decideCandidateRemove(emp("b"), cand, "open", at("09:30:00"))).toEqual({ allowed: false, code: "forbidden" });
    expect(decideCandidateRemove(emp("c", "general_affairs"), cand, "open", at("09:30:00")).allowed).toBe(false);
    expect(decideCandidateRemove(emp("d", "general_affairs_chief"), cand, "open", at("09:30:00")).allowed).toBe(true);
  });
  it("業務ルール13：投票済みは消せず、締め切り後は戻せない。消した候補は集計に出ない", () => {
    expect(decideCandidateRemove(emp("a"), { ...cand, hasVotes: true }, "open", at("10:00:00"))).toEqual({ allowed: false, code: "candidate_has_votes" });
    const removed = { ...cand, status: "removed" as const };
    expect(decideCandidateRestore(emp("a"), removed, "open", at("11:00:00")).allowed).toBe(true);
    expect(decideCandidateRestore(emp("a"), removed, "open", at("11:30:00"))).toEqual({ allowed: false, code: "poll_closed" });
    expect(tallyOfRows([{ name: "パン店", votes: 0, status: "removed" }])).toEqual([]);
  });
});

describe("業務ルール8 業務ルール15 業務ルール16 集計", () => {
  it("業務ルール16：同票は同順位で次をとばす", () => {
    const r = tallyOfRows([
      { name: "カレー店", votes: 5, status: "active" },
      { name: "そば店", votes: 3, status: "active" },
      { name: "定食店", votes: 3, status: "active" },
      { name: "パン店", votes: 1, status: "active" },
    ]);
    expect(r.map((x) => x.rank)).toEqual([1, 2, 2, 4]);
    expect(Object.keys(r[0]!).sort()).toEqual(["name", "rank", "votes"]);
  });
});

describe("業務ルール18 見られる情報", () => {
  it("業務ルール18：識別子とアクセス記録は総務部長だけ。だれがどこに投票したかは誰も見られない", () => {
    expect(canViewIdentities(emp("d", "general_affairs_chief"))).toBe(true);
    expect(canViewAccessLogs(emp("d", "general_affairs_chief"))).toBe(true);
    expect(canViewIdentities(emp("b"))).toBe(false);
    expect(canViewAccessLogs(emp("c", "general_affairs"))).toBe(false);
    expect(canViewVoteChoices()).toBe(false);
  });
});
