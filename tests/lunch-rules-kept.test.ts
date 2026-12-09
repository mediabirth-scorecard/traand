import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VoteNotices } from "@/components/lunch/VoteNotices";
import { decideCandidateRemove, decideCandidateRestore, decideTallyView, decideVote, type Actor } from "@/lib/lunch/access";
import { voteOutcomeOf, VOTE_TEXT } from "@/lib/lunch/ballot";
import { canDecideCost, checkMonthlyCost, MONTHLY_COST_LIMIT_YEN } from "@/lib/lunch/cost";
import { isBeforeDeadline, isBeforeOpen, isVotingWindow } from "@/lib/lunch/schedule";
import { tallyView } from "@/lib/lunch/tally-view";
import { rankTally } from "@/lib/lunch/tally";

// 業務ルール（TRAAND-DL-008）の行ごとに、本体の関数・画面の部品を実際に呼んで確かめる。時刻は日本時間。

const jst = (s: string) => new Date(`${s}+09:00`);
const a: Actor = { id: "11111111-1111-4111-8111-111111111111", role: "employee", status: "active" };
const chief: Actor = { id: "22222222-2222-4222-8222-222222222222", role: "general_affairs_chief", status: "active" };
const active = { status: "active" as const };

describe("業務ルール1 受付開始時刻と締め切り", () => {
  it("業務ルール1：8:59:59 は受付開始の前、9:00:00 からは前ではない", () => {
    expect(isBeforeOpen(jst("2027-01-12T08:59:59"))).toBe(true);
    expect(isBeforeOpen(jst("2027-01-12T09:00:00"))).toBe(false);
  });

  it("業務ルール1・業務ルール3：受付中の 9:00:00 の投票は通り、8:59:59 の投票は通らない", () => {
    expect(decideVote(a, "open", jst("2027-01-12T09:00:00"), false, active)).toEqual({ allowed: true });
    expect(decideVote(a, "open", jst("2027-01-12T08:59:59"), false, active)).toEqual({ allowed: false, code: "poll_not_open" });
  });

  it("業務ルール1・業務ルール7：投票日の前日以前・翌日以後には投票できない（当日の 9:00:00〜11:29:59 だけ）", () => {
    expect(isVotingWindow("2027-01-12", jst("2027-01-12T09:00:00"))).toBe(true);
    expect(isVotingWindow("2027-01-12", jst("2027-01-12T11:29:59"))).toBe(true);
    expect(isVotingWindow("2027-01-12", jst("2027-01-11T10:00:00"))).toBe(false);
    expect(isVotingWindow("2027-01-12", jst("2027-01-13T10:00:00"))).toBe(false);
    expect(isVotingWindow("2027-01-12", jst("2027-01-12T08:59:59"))).toBe(false);
    expect(isVotingWindow("2027-01-12", jst("2027-01-12T11:30:00"))).toBe(false);
  });

  it("業務ルール1・業務ルール7 の続き1：日付の境は日本時間（UTC の 15:00 が日本時間の翌日 0:00）", () => {
    expect(isVotingWindow("2027-01-12", new Date("2027-01-12T00:00:00Z"))).toBe(true);
    expect(isVotingWindow("2027-01-12", new Date("2027-01-11T15:00:00Z"))).toBe(false);
  });
});

describe("業務ルール7 締め切りの瞬間", () => {
  it("業務ルール7：11:29:59 は締め切り前で保存でき、11:30:00 ちょうど以降は締め切りを過ぎたと断る", () => {
    expect(isBeforeDeadline(jst("2027-01-12T11:29:59"))).toBe(true);
    expect(isBeforeDeadline(jst("2027-01-12T11:30:00"))).toBe(false);
    expect(decideVote(a, "open", jst("2027-01-12T11:29:59"), false, active)).toEqual({ allowed: true });
    expect(decideVote(a, "open", jst("2027-01-12T11:30:00"), false, active)).toEqual({ allowed: false, code: "poll_closed" });
    expect(decideVote(a, "open", jst("2027-01-12T11:30:01"), false, active)).toEqual({ allowed: false, code: "poll_closed" });
  });
});

describe("業務ルール8 受付前・締切済みの投票と集計の閲覧", () => {
  it("業務ルール8：pending と closed の間は投票できない", () => {
    expect(decideVote(a, "pending", jst("2027-01-12T08:30:00"), false, active)).toEqual({ allowed: false, code: "poll_not_open" });
    expect(decideVote(a, "closed", jst("2027-01-12T11:45:00"), false, active)).toEqual({ allowed: false, code: "poll_closed" });
  });

  it("業務ルール8：集計はいつでも見られ、8:30（投票0件）は全候補が0票で順位なし", () => {
    expect(decideTallyView(a)).toEqual({ allowed: true });
    const view = tallyView(rankTally([{ name: "カレー店", votes: 0, order: 0 }, { name: "そば店", votes: 0, order: 1 }]));
    expect(view.noVotes).toBe(true);
    expect(view.lines.map((l) => [l.name, l.votes, l.rank])).toEqual([["カレー店", "0票", ""], ["そば店", "0票", ""]]);
  });
});

describe("業務ルール13 候補を消せる条件と戻せる期間", () => {
  it("業務ルール13：投票が付いた候補は消せず、締め切りを過ぎたら戻せない", () => {
    const voted = { registeredBy: a.id, status: "active" as const, hasVotes: true };
    expect(decideCandidateRemove(a, voted, "open", jst("2027-01-12T10:00:00"))).toEqual({ allowed: false, code: "candidate_has_votes" });
    const removed = { registeredBy: a.id, status: "removed" as const, hasVotes: false };
    expect(decideCandidateRestore(a, removed, "open", jst("2027-01-12T11:00:00"))).toEqual({ allowed: true });
    expect(decideCandidateRestore(a, removed, "closed", jst("2027-01-12T11:31:00"))).toEqual({ allowed: false, code: "poll_closed" });
    expect(decideCandidateRestore(chief, removed, "open", jst("2027-01-12T11:00:00"))).toEqual({ allowed: true });
  });
});

describe("業務ルール17 知らせ", () => {
  const html = (p: { status: "pending" | "open" | "closed"; hasVoted: boolean; done: boolean }) =>
    renderToStaticMarkup(createElement(VoteNotices, { ...p, error: null }));

  it("業務ルール17：投票が保存された（201）ら画面に「投票しました」と出す", () => {
    expect(voteOutcomeOf(201, null, null)).toEqual({ kind: "voted" });
    const out = html({ status: "open", hasVoted: true, done: true });
    expect(out).toContain(VOTE_TEXT.voted);
    expect(out).toContain("投票しました");
  });

  it("業務ルール17：11:30 になったら帯のラベルが「締切済み」に変わり、通知は送らず画面だけで伝える", () => {
    const out = html({ status: "closed", hasVoted: false, done: false });
    expect(out).toContain("締切済み");
    expect(out).toContain(VOTE_TEXT.closed);
    expect(out).not.toContain("投票しました");
  });
});

describe("業務ルール20 費用の上限", () => {
  it("業務ルール20・業務ルール20 の続き1：月14,210円（税抜）まで。13,000円は範囲内、14,300円は超え", () => {
    expect(MONTHLY_COST_LIMIT_YEN).toBe(14210);
    expect(checkMonthlyCost(13000).within).toBe(true);
    expect(checkMonthlyCost(14300)).toEqual({ yen: 14300, limit: 14210, within: false, over_by: 90 });
    expect(checkMonthlyCost(14210).within).toBe(true);
    expect(checkMonthlyCost(14211)).toMatchObject({ within: false, over_by: 1 });
    expect(() => checkMonthlyCost(-1)).toThrow();
  });

  it("業務ルール20：内容を決めるのは総務部長、総務部と社員は決めない", () => {
    expect(canDecideCost("general_affairs_chief")).toBe(true);
    expect(canDecideCost("general_affairs")).toBe(false);
    expect(canDecideCost("employee")).toBe(false);
  });
});
