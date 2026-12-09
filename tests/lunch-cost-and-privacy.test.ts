import { describe, expect, it } from "vitest";
import { MONTHLY_COST_LIMIT_YEN, checkMonthlyCost } from "@/lib/lunch/cost";
import { tallyOfRows } from "@/lib/lunch/tally";
import { tallyView } from "@/lib/lunch/tally-view";

describe("業務ルール20 費用の上限", () => {
  it("業務ルール20：上限は月14,210円（税抜）", () => {
    expect(MONTHLY_COST_LIMIT_YEN).toBe(14210);
  });
  it("業務ルール20：13,000円 → 範囲内", () => {
    expect(checkMonthlyCost(13000)).toBe("within_limit");
  });
  it("業務ルール20：14,300円 → 上限を超える", () => {
    expect(checkMonthlyCost(14300)).toBe("over_limit");
  });
  it("業務ルール20：14,210円ちょうど → 範囲内", () => {
    expect(checkMonthlyCost(14210)).toBe("within_limit");
  });
  it("業務ルール20 の続き1：14,211円 → 上限を超える", () => {
    expect(checkMonthlyCost(14211)).toBe("over_limit");
  });
});

describe("業務ルール18 見られる情報", () => {
  it("業務ルール18：集計に出るのは候補の名前・得票数・順位だけ（投票者の識別子は無い）", () => {
    const rows = tallyOfRows([
      { name: "カレー店", votes: 5, status: "active" },
      { name: "そば店", votes: 3, status: "active" },
    ]);
    for (const r of rows) expect(Object.keys(r).sort()).toEqual(["name", "rank", "votes"]);
    const view = tallyView(rows);
    for (const l of view.lines) expect(Object.keys(l).sort()).toEqual(["key", "name", "rank", "top", "votes"]);
    expect(JSON.stringify(view)).not.toMatch(/voter|employee|user_id|%/);
  });
});
