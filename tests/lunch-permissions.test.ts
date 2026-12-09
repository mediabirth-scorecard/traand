import { describe, expect, it } from "vitest";
import {
  canChangeSchedule,
  canViewAccessLogs,
  canViewIdentities,
  canViewVoteChoices,
  decideCandidateCreate,
  decideCandidateRemove,
  decideCandidateRestore,
  decideTallyView,
  decideVote,
  type Actor,
  type Role,
} from "@/lib/lunch/access";

const actor = (role: Role, status: Actor["status"] = "active"): Actor => ({
  id: `00000000-0000-4000-8000-0000000000${role.length}`,
  role,
  status,
});
const at = (time: string) => new Date(`2027-01-12T${time}+09:00`);
const ROLES: Role[] = ["employee", "general_affairs", "general_affairs_chief"];

describe("業務ルール12 権限表どおりの役割", () => {
  it("業務ルール12：総務部長だけが識別子・アクセス記録を見られる", () => {
    for (const r of ROLES) {
      const chief = r === "general_affairs_chief";
      expect(canViewIdentities(actor(r))).toBe(chief);
      expect(canViewAccessLogs(actor(r))).toBe(chief);
    }
    expect(canViewIdentities(actor("general_affairs_chief", "inactive"))).toBe(false);
  });

  it("業務ルール12：ほかの人の候補を消す・戻せるのは総務部長だけ", () => {
    const facts = { registeredBy: "someone-else", status: "active" as const, hasVotes: false };
    const removed = { ...facts, status: "removed" as const };
    for (const r of ROLES) {
      const chief = r === "general_affairs_chief";
      expect(decideCandidateRemove(actor(r), facts, "open", at("10:00:00")).allowed).toBe(chief);
      expect(decideCandidateRestore(actor(r), removed, "open", at("10:00:00")).allowed).toBe(chief);
    }
  });

  it("業務ルール18：だれがどの候補に投票したかと時刻の変更は、どの役割もできない", () => {
    expect(canViewVoteChoices()).toBe(false);
    expect(canChangeSchedule()).toBe(false);
  });

  it("業務ルール8：全ての役割が投票・登録・集計の閲覧に入れ、使えない社員は断られる", () => {
    for (const r of ROLES) {
      expect(decideTallyView(actor(r)).allowed).toBe(true);
      expect(decideCandidateCreate(actor(r), "open", at("10:00:00")).allowed).toBe(true);
      expect(decideVote(actor(r), "open", at("10:00:00"), false, { status: "active" }).allowed).toBe(true);
      expect(decideTallyView(actor(r, "inactive"))).toEqual({ allowed: false, code: "employee_inactive" });
    }
  });
});
