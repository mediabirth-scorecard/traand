import type { Role } from "@/lib/lunch/access";

// 費用の上限（TRAAND-DL-008「費用の上限」・「計算・期限・端数」の金額の計算・業務ルール20）。
// 費用は月14,210円（税抜）まで。ちょうど 14,210円は範囲内、14,211円は超え。
// お金のやりとり（決済・請求）はしない。ここは月の費用（税抜・円の整数）を上限と比べるだけ。
// 費用を払うのは総務部（general_affairs）、内容を決めるのは総務部長（general_affairs_chief）。

/** 月の費用の上限（税抜・円） */
export const MONTHLY_COST_LIMIT_YEN = 14210;

/** 費用を払う役割 */
export const COST_PAYER_ROLE: Role = "general_affairs";
/** 費用の内容を決める役割 */
export const COST_DECIDER_ROLE: Role = "general_affairs_chief";

export type CostCheck = { yen: number; limit: number; within: boolean; over_by: number };

/** 月の費用（税抜・円の整数で0以上）を上限と比べる。形の合わない値は投げる */
export function checkMonthlyCost(yen: number): CostCheck {
  if (!Number.isInteger(yen) || yen < 0) throw new RangeError("cost_yen_invalid");
  const over = Math.max(0, yen - MONTHLY_COST_LIMIT_YEN);
  return { yen, limit: MONTHLY_COST_LIMIT_YEN, within: over === 0, over_by: over };
}

/** 費用の内容を決められる役割か（総務部長だけ） */
export function canDecideCost(role: Role): boolean {
  return role === COST_DECIDER_ROLE;
}
