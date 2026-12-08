import { describe, expect, it } from "vitest";
import { advanceStatus, statusAt } from "@/lib/lunch/poll";
import { jstIso, rankTally } from "@/lib/lunch/tally";
import { POLL_STATUS_LABEL, PURPOSE_LINE, tallyView } from "@/lib/lunch/tally-view";

const jst = (s: string) => new Date(`${s}+09:00`);

describe("業務ルール16 同票のときの表示", () => {
  it("業務ルール16・業務ルール16 の続き1：5・3・3・1票は 1位・2位・2位・4位、同じ順位は登録した順", () => {
    const rows = rankTally([
      { name: "パン店", votes: 1, order: 3 },
      { name: "そば店", votes: 3, order: 1 },
      { name: "カレー店", votes: 5, order: 0 },
      { name: "定食店", votes: 3, order: 2 },
    ]);
    expect(rows).toEqual([
      { rank: 1, name: "カレー店", votes: 5 },
      { rank: 2, name: "そば店", votes: 3 },
      { rank: 2, name: "定食店", votes: 3 },
      { rank: 4, name: "パン店", votes: 1 },
    ]);
  });
});

describe("業務ルール15 集計の更新と表示", () => {
  it("業務ルール15・業務ルール15 の続き4：出すのは名前・得票数・順位だけで、割合は出さない", () => {
    const rows = rankTally([{ name: "カレー店", votes: 5, order: 0 }, { name: "そば店", votes: 4, order: 1 }]);
    for (const r of rows) expect(Object.keys(r).sort()).toEqual(["name", "rank", "votes"]);
    const view = tallyView(rows);
    expect(view.lines.map((l) => [l.rank, l.name, l.votes])).toEqual([["1位", "カレー店", "5票"], ["2位", "そば店", "4票"]]);
    expect(JSON.stringify(view)).not.toContain("%");
    expect(view.lines[0]!.top).toBe(true);
  });

  it("業務ルール15 の続き2：票が増えると数え直した数が出る（4票→5票）", () => {
    expect(rankTally([{ name: "カレー店", votes: 4, order: 0 }])[0]!.votes).toBe(4);
    expect(rankTally([{ name: "カレー店", votes: 5, order: 0 }])[0]!.votes).toBe(5);
  });

  it("業務ルール8：投票が0件のときは全候補を0票で並べ、順位は出さない", () => {
    const view = tallyView(rankTally([{ name: "カレー店", votes: 0, order: 0 }, { name: "そば店", votes: 0, order: 1 }]));
    expect(view.noVotes).toBe(true);
    expect(view.lines.map((l) => [l.rank, l.votes])).toEqual([["", "0票"], ["", "0票"]]);
  });

  it("数えた時刻は日本時間の ISO 8601", () => {
    expect(jstIso(new Date("2027-01-12T01:00:00Z"))).toBe("2027-01-12T10:00:00+09:00");
  });

  it("帯のラベルと利用目的の1行", () => {
    expect(POLL_STATUS_LABEL).toEqual({ pending: "受付前", open: "受付中", closed: "締切済み" });
    expect(PURPOSE_LINE).toBe("昼休みのお店を決めるためだけに使う");
  });
});

describe("業務ルール2 投票日の状態の切り替え", () => {
  it("業務ルール2・業務ルール1：8:59:59 は pending、9:00:00 は open、11:30:00 は closed", () => {
    expect(statusAt(jst("2027-01-12T08:59:59"))).toBe("pending");
    expect(statusAt(jst("2027-01-12T09:00:00"))).toBe("open");
    expect(statusAt(jst("2027-01-12T11:29:59"))).toBe("open");
    expect(statusAt(jst("2027-01-12T11:30:00"))).toBe("closed");
  });

  it("業務ルール2：進むだけで戻らない（closed は open に戻らない）", () => {
    expect(advanceStatus("pending", jst("2027-01-12T09:00:00"))).toBe("open");
    expect(advanceStatus("open", jst("2027-01-12T11:30:00"))).toBe("closed");
    expect(advanceStatus("closed", jst("2027-01-12T10:00:00"))).toBe("closed");
  });
});
