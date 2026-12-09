// 成功の物差しの計測（TRAAND-SM-001）。二重の投票の試みを、日ごとに数えられるよう1行のログに残す。
// 持つのは計測の名前と投票日だけ（社員の番号・選んだ候補は入れない）。

export const METRIC_VOTE_DOUBLE = "vote_double";

export type MetricLine = { metric: string; day: string };

/** 計測の1行（日ごとに数えるための形）。day は投票日 YYYY-MM-DD */
export function metricLine(metric: string, day: string): MetricLine {
  return { metric, day };
}

/** 二重の投票の試み（すでに投票済みの人の2回目）を1件数える */
export function recordVoteDouble(day: string, log: (line: string) => void = (l) => console.info(l)): MetricLine {
  const line = metricLine(METRIC_VOTE_DOUBLE, day);
  try {
    log(JSON.stringify(line));
  } catch {
    // 数えられなくても投票の断りは変えない
  }
  return line;
}
