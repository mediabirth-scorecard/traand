import type { Sql, Tx } from "@/lib/db";

// 集計（docs/api-spec.md 3.8・TRAAND-DL-008「集計の更新と表示」「同票のときの表示」「計算・期限・端数」）。
// 毎回、保存された投票から数え直す（置いておかない）。消した印の付いた候補は含めない。
// 返すのは候補の名前・得票数・順位だけ。割合・候補の番号・登録者・だれがどこに投票したかは返さない。

type Db = Sql | Tx;

export type TallyRow = { rank: number; name: string; votes: number };

/** 数える前の1行（登録した順を決めるための created_at と並びの番号を持つ） */
export type CountedCandidate = { name: string; votes: number; order: number };

/**
 * 得票数の多い順に並べ、順位を付ける。同票は同じ順位、次の順位は同じ順位の数だけとばす。
 * 同じ順位の中は登録した順（order の小さい順）。例：5・3・3・1 → 1位・2位・2位・4位
 */
export function rankTally(rows: readonly CountedCandidate[]): TallyRow[] {
  const sorted = [...rows].sort((a, b) => b.votes - a.votes || a.order - b.order);
  const out: TallyRow[] = [];
  sorted.forEach((row, i) => {
    const prev = out[i - 1];
    const rank = prev && sorted[i - 1]!.votes === row.votes ? prev.rank : i + 1;
    out.push({ rank, name: row.name, votes: row.votes });
  });
  return out;
}

/** 数える候補の1行（消した印 removed の付いた物も含めて受け取る） */
export type TallySource = { name: string; votes: number; status: "active" | "removed" };

/**
 * 業務ルール13：消した印の付いた候補は集計に出さない（締め切りまでに戻すと active になり再び出る）。
 * 残った候補を登録した順のまま数え、順位を付ける。
 */
export function tallyOfRows(rows: readonly TallySource[]): TallyRow[] {
  const visible = rows.filter((r) => r.status === "active");
  return rankTally(visible.map((r, order) => ({ name: r.name, votes: r.votes, order })));
}

/** その投票日の active の候補ごとの得票数を数え、順位を付けて返す */
export async function tallyOf(sql: Db, pollId: string): Promise<TallyRow[]> {
  const rows = await sql<TallySource[]>`
    select c.name, count(v.id)::int as votes, c.status
    from app.candidates c
    left join app.votes v on v.candidate_id = c.id and v.poll_id = c.poll_id
    where c.poll_id = ${pollId} and c.status = 'active'
    group by c.id, c.name, c.status, c.created_at
    order by c.created_at asc, c.id asc`;
  return tallyOfRows(rows);
}

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 数えた時刻を ISO 8601 の日本時間（+09:00）に */
export function jstIso(now: Date): string {
  return new Date(now.getTime() + JST_OFFSET_MS).toISOString().replace(/\.\d{3}Z$/, "+09:00");
}
