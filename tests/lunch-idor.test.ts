import { describe, expect, it } from "vitest";
import { candidateFlagsFor, decideCandidateRemove, decideCandidateRestore, type Actor } from "@/lib/lunch/access";
import { removeIdOf } from "@/lib/lunch/candidate-remove";

const owner: Actor = { id: "00000000-0000-4000-8000-00000000000a", role: "employee", status: "active" };
const other: Actor = { id: "00000000-0000-4000-8000-00000000000b", role: "employee", status: "active" };
const staff: Actor = { id: "00000000-0000-4000-8000-00000000000c", role: "general_affairs", status: "active" };
const now = new Date("2027-01-12T10:00:00+09:00");
const mine = { registeredBy: owner.id, status: "active" as const, hasVotes: false };

describe("業務ルール12 別の人の候補の番号を指しても操作できない（idor）", () => {
  it("業務ルール12：ほかの社員・総務部は、他人の候補を消せず 403 forbidden になる", () => {
    for (const a of [other, staff]) {
      expect(decideCandidateRemove(a, mine, "open", now)).toEqual({ allowed: false, code: "forbidden" });
      expect(decideCandidateRestore(a, { ...mine, status: "removed" }, "open", now)).toEqual({ allowed: false, code: "forbidden" });
    }
  });

  it("業務ルール12：登録した本人は自分の候補だけ消せ、印の mine も本人にだけ付く", () => {
    expect(decideCandidateRemove(owner, mine, "open", now).allowed).toBe(true);
    expect(candidateFlagsFor(owner, mine, "open", now)).toMatchObject({ mine: true, can_remove: true });
    expect(candidateFlagsFor(other, mine, "open", now)).toMatchObject({ mine: false, can_remove: false, can_restore: false });
  });

  it("業務ルール12：番号の形が不正な物や :restore の付いた物は消す窓口の対象にならない", () => {
    expect(removeIdOf("abc")).toBeNull();
    expect(removeIdOf("00000000-0000-4000-8000-000000000100:restore")).toBeNull();
    expect(removeIdOf("00000000-0000-4000-8000-000000000100")).toBe("00000000-0000-4000-8000-000000000100");
  });
});
