// 費用の上限（TRAAND-DL-008 業務ルール20）。月14,210円（税抜）まで。お金のやりとりは行わず、上限との比べ合わせだけ。

export const MONTHLY_COST_LIMIT_YEN = 14210;

export type CostCheck = "within_limit" | "over_limit";

/** 月の費用（円・税抜）を上限と比べる。上限ちょうどは範囲内 */
export function checkMonthlyCost(yen: number): CostCheck {
  return yen <= MONTHLY_COST_LIMIT_YEN ? "within_limit" : "over_limit";
}
