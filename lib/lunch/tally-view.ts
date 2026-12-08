import type { PollStatus } from "@/lib/lunch/access";
import type { TallyRow } from "@/lib/lunch/tally";

// 今日の集計の画面（S02。TRAAND-DL-012#3）に出す物を決める。画面の部品はこれを描くだけ。
// 出すのは候補の名前・得票数・順位だけ（TRAAND-DL-008「集計の更新と表示」）。時刻は出さない（人の決め TRAAND-DR-033）。

/** 上の帯の文字ラベル */
export const POLL_STATUS_LABEL: Record<PollStatus, string> = { pending: "受付前", open: "受付中", closed: "締切済み" };

/** 画面の下の利用目的の1行（人の決め TRAAND-DR-030） */
export const PURPOSE_LINE = "昼休みのお店を決めるためだけに使う";

export const TALLY_TEXT = {
  noVotes: "まだ投票がありません",
  loadFailed: "集計を読み込めません",
  reload: "再読み込みする",
  backToVote: "投票へ戻る",
  noCandidates: "候補はまだありません",
} as const;

export type TallyLine = { key: string; name: string; votes: string; rank: string; top: boolean };

export type TallyView = { lines: TallyLine[]; noVotes: boolean };

/** 集計の行を画面の行に。投票が0件なら全候補を「0票」で並べ、順位は出さない */
export function tallyView(rows: readonly TallyRow[]): TallyView {
  const noVotes = rows.every((r) => r.votes === 0);
  const lines = rows.map((r, i) => ({
    key: `${i}-${r.name}`,
    name: r.name,
    votes: `${r.votes}票`,
    rank: noVotes ? "" : `${r.rank}位`,
    top: !noVotes && r.rank === 1,
  }));
  return { lines, noVotes };
}
