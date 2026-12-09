import { describe, expect, it, vi } from "vitest";
import { METRIC_VOTE_DOUBLE, recordVoteDouble } from "@/lib/lunch/metrics";
import { castVote } from "@/lib/lunch/vote";
import type { Actor } from "@/lib/lunch/access";

const A: Actor = { id: "00000000-0000-4000-8000-00000000000a", role: "employee", status: "active" };
const CURRY = "00000000-0000-4000-8000-0000000000c1";

describe("成功の物差し vote_double", () => {
  it("計測の名前は vote_double、持つのは名前と日だけ", () => {
    const lines: string[] = [];
    const line = recordVoteDouble("2027-01-12", (l) => lines.push(l));
    expect(line).toEqual({ metric: "vote_double", day: "2027-01-12" });
    expect(METRIC_VOTE_DOUBLE).toBe("vote_double");
    expect(JSON.parse(lines[0])).toEqual({ metric: "vote_double", day: "2027-01-12" });
  });

  it("2回目の投票（already_voted）で1件数え、1回目では数えない", async () => {
    const voters = new Set<string>();
    const tx = async (strings: TemplateStringsArray, ...values: unknown[]) => {
      const text = strings.join("?");
      if (text.includes("from app.lunch_polls")) return [{ id: "p1", poll_date: "2027-01-12", status: "open" }];
      if (text.includes("select id from app.votes")) return voters.has(values[1] as string) ? [{ id: "v" }] : [];
      if (text.includes("from app.candidates")) return [{ status: "active" }];
      if (text.includes("from app.write_attempts")) return [{ n: 0 }];
      if (text.includes("insert into app.votes")) {
        voters.add(values[1] as string);
        return [{ id: "n" }];
      }
      return [];
    };
    const sql = { begin: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx) } as never;
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    const clock = () => new Date("2027-01-12T10:00:00+09:00");
    expect((await castVote(sql, A, CURRY, clock)).ok).toBe(true);
    expect(spy).not.toHaveBeenCalled();
    const second = await castVote(sql, A, CURRY, clock);
    expect(second).toEqual({ ok: false, code: "already_voted" });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(JSON.parse(spy.mock.calls[0][0] as string)).toEqual({ metric: "vote_double", day: "2027-01-12" });
    spy.mockRestore();
  });
});
