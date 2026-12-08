import { describe, expect, it } from "vitest";
import {
  canChangeRole,
  canChangeSchedule,
  canViewAccessLogs,
  canViewIdentities,
  canViewVoteChoices,
  candidateFlagsFor,
  decideCandidateCreate,
  decideCandidateRemove,
  decideCandidateRestore,
  decideEmployeeAccess,
  decideTallyView,
  decideVote,
  mayIncludeRegisteredBy,
  type Actor,
  type CandidateFacts,
} from "@/lib/lunch/access";
import { isBeforeDeadline, isBeforeOpen, jstDateOf } from "@/lib/lunch/schedule";

// ログインと権限の試験：TRAAND-DL-007（⑥ 権限表）・TRAAND-DL-008（⑦ 業務ルールの具体例）・docs/api-spec.md のとおりに判定するか。
const at = (hms: string) => new Date(`2027-01-12T${hms}+09:00`);

const A: Actor = { id: "a", role: "employee", status: "active" };
const B: Actor = { id: "b", role: "employee", status: "active" };
const C: Actor = { id: "c", role: "general_affairs", status: "active" };
const D: Actor = { id: "d", role: "general_affairs_chief", status: "active" };
const retired: Actor = { id: "x", role: "employee", status: "inactive" };
const retiredChief: Actor = { id: "y", role: "general_affairs_chief", status: "inactive" };

const sobaByA: CandidateFacts = { registeredBy: "a", status: "active", hasVotes: false };

describe("時刻（日本時間・サーバーの時刻）", () => {
  it("投票日は日本時間の日付で、UTC の前日 15:00 以降は次の日になる", () => {
    expect(jstDateOf(new Date("2027-01-11T15:00:00Z"))).toBe("2027-01-12");
    expect(jstDateOf(new Date("2027-01-11T14:59:59Z"))).toBe("2027-01-11");
  });
  it("8:59:59 は受付前、9:00:00 は受付開始。11:29:59 は締め切り前、11:30:00 ちょうどは締め切りの後", () => {
    expect(isBeforeOpen(at("08:59:59"))).toBe(true);
    expect(isBeforeOpen(at("09:00:00"))).toBe(false);
    expect(isBeforeDeadline(at("11:29:59"))).toBe(true);
    expect(isBeforeDeadline(at("11:30:00"))).toBe(false);
  });
});

describe("社員の窓口に入れる人", () => {
  it("使える社員はどの役割でも入れ、inactive の社員は employee_inactive で断る", () => {
    for (const actor of [A, C, D]) expect(decideEmployeeAccess(actor)).toEqual({ allowed: true });
    expect(decideEmployeeAccess(retired)).toEqual({ allowed: false, code: "employee_inactive" });
    expect(decideEmployeeAccess(retiredChief)).toEqual({ allowed: false, code: "employee_inactive" });
  });
  it("集計は全ての役割が見られる（inactive は不可）", () => {
    for (const actor of [A, C, D]) expect(decideTallyView(actor).allowed).toBe(true);
    expect(decideTallyView(retired)).toEqual({ allowed: false, code: "employee_inactive" });
  });
});

describe("総務部長だけができること", () => {
  it("ほかの社員の識別子・役割、アクセス記録、役割の変更は総務部長だけ（総務部・社員は不可）", () => {
    for (const fn of [canViewIdentities, canViewAccessLogs, canChangeRole, mayIncludeRegisteredBy]) {
      expect([fn(A), fn(C), fn(D), fn(retiredChief)]).toEqual([false, false, true, false]);
    }
  });
  it("だれがどの候補に投票したかと、受付の時刻の変更は、どの役割もできない", () => {
    expect(canViewVoteChoices()).toBe(false);
    expect(canChangeSchedule()).toBe(false);
  });
});

describe("候補を登録する（全ての役割・11:30 まで・受付前でも可）", () => {
  it("8:00 の受付前に登録できる。11:30:00 以降と締切済みは poll_closed", () => {
    expect(decideCandidateCreate(A, "pending", at("08:00:00"))).toEqual({ allowed: true });
    expect(decideCandidateCreate(C, "open", at("11:29:59"))).toEqual({ allowed: true });
    expect(decideCandidateCreate(B, "open", at("11:30:00"))).toEqual({ allowed: false, code: "poll_closed" });
    expect(decideCandidateCreate(D, "closed", at("10:00:00"))).toEqual({ allowed: false, code: "poll_closed" });
    expect(decideCandidateCreate(retired, "open", at("10:00:00"))).toEqual({ allowed: false, code: "employee_inactive" });
  });
});

describe("候補を消す・戻す（本人と総務部長・投票0件・締め切りまで）", () => {
  it("A が登録した0票の候補：A と総務部長 D は消せ、社員 B と総務部 C は forbidden", () => {
    expect(decideCandidateRemove(A, sobaByA, "open", at("09:30:00"))).toEqual({ allowed: true });
    expect(decideCandidateRemove(D, sobaByA, "open", at("09:30:00"))).toEqual({ allowed: true });
    expect(decideCandidateRemove(B, sobaByA, "open", at("09:30:00"))).toEqual({ allowed: false, code: "forbidden" });
    expect(decideCandidateRemove(C, sobaByA, "open", at("09:30:00"))).toEqual({ allowed: false, code: "forbidden" });
  });
  it("投票が付いた候補は消せず、既に消した候補は candidate_not_active、締め切り後は poll_closed", () => {
    expect(decideCandidateRemove(A, { ...sobaByA, hasVotes: true }, "open", at("10:00:00"))).toEqual({ allowed: false, code: "candidate_has_votes" });
    expect(decideCandidateRemove(A, { ...sobaByA, status: "removed" }, "open", at("10:00:00"))).toEqual({ allowed: false, code: "candidate_not_active" });
    expect(decideCandidateRemove(A, sobaByA, "open", at("11:30:00"))).toEqual({ allowed: false, code: "poll_closed" });
  });
  it("消した候補は 11:00 に戻せ、11:30 を過ぎると戻せない。消していない候補は candidate_not_removed", () => {
    const removed: CandidateFacts = { ...sobaByA, status: "removed" };
    expect(decideCandidateRestore(A, removed, "open", at("11:00:00"))).toEqual({ allowed: true });
    expect(decideCandidateRestore(D, removed, "open", at("11:00:00"))).toEqual({ allowed: true });
    expect(decideCandidateRestore(C, removed, "open", at("11:00:00"))).toEqual({ allowed: false, code: "forbidden" });
    expect(decideCandidateRestore(A, removed, "closed", at("11:31:00"))).toEqual({ allowed: false, code: "poll_closed" });
    expect(decideCandidateRestore(A, sobaByA, "open", at("11:00:00"))).toEqual({ allowed: false, code: "candidate_not_removed" });
  });
  it("一覧の印：mine は登録した本人だけ、消す・戻すの印は判定のとおり", () => {
    expect(candidateFlagsFor(A, sobaByA, "open", at("10:00:00"))).toEqual({ mine: true, can_remove: true, can_restore: false });
    expect(candidateFlagsFor(B, sobaByA, "open", at("10:00:00"))).toEqual({ mine: false, can_remove: false, can_restore: false });
    expect(candidateFlagsFor(D, { ...sobaByA, status: "removed" }, "open", at("10:00:00"))).toEqual({ mine: false, can_remove: false, can_restore: true });
  });
});

describe("投票する（サーバーの確認4つ）", () => {
  const curry = { status: "active" as const };
  it("使える社員が 10:00 に受付中の使える候補へ投票 → 通る。9:00:00 ちょうど・11:29:59 も通る", () => {
    expect(decideVote(A, "open", at("10:00:00"), false, curry)).toEqual({ allowed: true });
    expect(decideVote(C, "open", at("09:00:00"), false, curry)).toEqual({ allowed: true });
    expect(decideVote(D, "open", at("11:29:59"), false, curry)).toEqual({ allowed: true });
  });
  it("8:30・8:59:59 は poll_not_open、11:30:00 と締切済みは poll_closed", () => {
    expect(decideVote(B, "pending", at("08:30:00"), false, curry)).toEqual({ allowed: false, code: "poll_not_open" });
    expect(decideVote(B, "open", at("08:59:59"), false, curry)).toEqual({ allowed: false, code: "poll_not_open" });
    expect(decideVote(B, "open", at("11:30:00"), false, curry)).toEqual({ allowed: false, code: "poll_closed" });
    expect(decideVote(B, "closed", at("11:45:00"), false, curry)).toEqual({ allowed: false, code: "poll_closed" });
  });
  it("2回目は already_voted、消した印の候補・見つからない候補は candidate_unavailable、inactive は employee_inactive", () => {
    expect(decideVote(A, "open", at("10:05:00"), true, curry)).toEqual({ allowed: false, code: "already_voted" });
    expect(decideVote(A, "open", at("10:00:00"), false, { status: "removed" })).toEqual({ allowed: false, code: "candidate_unavailable" });
    expect(decideVote(A, "open", at("10:00:00"), false, null)).toEqual({ allowed: false, code: "candidate_unavailable" });
    expect(decideVote(retired, "open", at("10:00:00"), false, curry)).toEqual({ allowed: false, code: "employee_inactive" });
  });
});
