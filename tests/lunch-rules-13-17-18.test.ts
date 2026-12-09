import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  canViewAccessLogs,
  canViewIdentities,
  canViewVoteChoices,
  candidateFlagsFor,
  decideCandidateRemove,
  decideCandidateRestore,
  mayIncludeRegisteredBy,
  type Actor,
} from "@/lib/lunch/access";
import { ballotNotice, canVoteNow, VOTE_TEXT } from "@/lib/lunch/ballot";
import { POLL_STATUS_LABEL, tallyView } from "@/lib/lunch/tally-view";
import { tallyOfRows } from "@/lib/lunch/tally";
import { VoteNotices } from "@/components/lunch/VoteNotices";

const at = (hms: string) => new Date(`2027-01-12T${hms}+09:00`);
const emp = (id: string, role: Actor["role"] = "employee"): Actor => ({ id, role, status: "active" });
const pan = { registeredBy: "a", status: "active" as const, hasVotes: false };

describe("業務ルール13 候補を消せる条件と戻せる期間", () => {
  it("業務ルール13：0票のパン店は登録者が消せて、1票あるカレー店は消せない", () => {
    expect(decideCandidateRemove(emp("a"), pan, "open", at("10:00:00")).allowed).toBe(true);
    expect(decideCandidateRemove(emp("a"), { ...pan, hasVotes: true }, "open", at("10:00:00"))).toEqual({
      allowed: false,
      code: "candidate_has_votes",
    });
  });
  it("業務ルール13：締め切り前の 11:00 は戻せて、11:30 を過ぎると戻せない", () => {
    const removed = { ...pan, status: "removed" as const };
    expect(decideCandidateRestore(emp("a"), removed, "open", at("11:00:00")).allowed).toBe(true);
    expect(decideCandidateRestore(emp("a"), removed, "open", at("11:30:01"))).toEqual({ allowed: false, code: "poll_closed" });
    expect(candidateFlagsFor(emp("a"), removed, "open", at("11:00:00")).can_restore).toBe(true);
  });
  it("業務ルール13：消した候補は集計に出ず、戻すと再び出る", () => {
    const rows = [
      { name: "カレー店", votes: 1, status: "active" as const },
      { name: "パン店", votes: 0, status: "removed" as const },
    ];
    expect(tallyOfRows(rows).map((r) => r.name)).toEqual(["カレー店"]);
    expect(tallyOfRows([rows[0]!, { ...rows[1]!, status: "active" as const }]).map((r) => r.name)).toEqual(["カレー店", "パン店"]);
  });
});

describe("業務ルール17 知らせ（画面の表示だけ）", () => {
  it("業務ルール17：保存されたら画面に「投票しました」と出る", () => {
    const html = renderToStaticMarkup(createElement(VoteNotices, { status: "open", hasVoted: true, done: true, error: null }));
    expect(VOTE_TEXT.voted).toBe("投票しました");
    expect(html).toContain("投票しました");
  });
  it("業務ルール17：11:30 に状態表示が「締切済み」に変わり、投票はできなくなる", () => {
    expect(POLL_STATUS_LABEL.open).toBe("受付中");
    expect(POLL_STATUS_LABEL.closed).toBe("締切済み");
    const html = renderToStaticMarkup(createElement(VoteNotices, { status: "closed", hasVoted: false, done: false, error: null }));
    expect(html).toContain("締切済み");
    expect(ballotNotice("closed", false)).toBe(VOTE_TEXT.closed);
    expect(canVoteNow("closed", false)).toBe(false);
  });
});

describe("業務ルール18 見られる情報と個人情報", () => {
  it("業務ルール18：集計に出るのは候補の名前・得票数・順位だけ（割合なし）", () => {
    const rows = tallyOfRows([{ name: "カレー店", votes: 5, status: "active" }]);
    expect(Object.keys(rows[0]!).sort()).toEqual(["name", "rank", "votes"]);
    expect(Object.keys(tallyView(rows).lines[0]!).sort()).toEqual(["key", "name", "rank", "top", "votes"]);
    expect(JSON.stringify(tallyView(rows))).not.toContain("%");
  });
  it("業務ルール18：だれがどの候補に投票したかは総務部長も見られない", () => {
    expect(canViewVoteChoices()).toBe(false);
  });
  it("業務ルール18：識別子・役割・アクセス記録は総務部長だけが見られる", () => {
    const chief = emp("d", "general_affairs_chief");
    expect(canViewIdentities(chief)).toBe(true);
    expect(canViewAccessLogs(chief)).toBe(true);
    expect(mayIncludeRegisteredBy(chief)).toBe(true);
    for (const a of [emp("b"), emp("c", "general_affairs")]) {
      expect(canViewIdentities(a)).toBe(false);
      expect(canViewAccessLogs(a)).toBe(false);
      expect(mayIncludeRegisteredBy(a)).toBe(false);
    }
  });
});
