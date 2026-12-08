import type { ErrorCode } from "@/lib/lunch/api-error";
import { isValidCandidateName } from "@/lib/lunch/candidates-name";

// S03 候補の登録（TRAAND-DL-012#4）に出す言葉と、窓口の返事から画面の結果を決める処理。
// 主ボタンの言葉は「候補を登録」（決め直し TRAAND-AF-026）。確かめはサーバーの窓口が行い、画面は結果を出すだけ。

export const CANDIDATE_TEXT = {
  title: "候補の登録",
  submit: "候補を登録",
  label: "候補の名前",
  hint: "例：唐揚げ定食",
  caution: "候補の名前に個人の名前や連絡先を入れないでください。",
  backToVote: "投票へ戻る",
  failed: "登録できませんでした",
  partial: "一部の候補を表示できません",
  needName: "名前を入力してください。",
  listTitle: "今日の候補",
} as const;

/** 「候補を登録」を押せるか（入力があり、送信中でない。長さの確かめはサーバーも行う） */
export function canSubmitCandidate(name: string, sending: boolean): boolean {
  return !sending && name.trim().length > 0;
}

/** 送る前に画面で分かる誤り（50文字を超えるなど）。サーバーと同じ決まり */
export function localNameError(name: string): string | null {
  if (name.trim().length === 0) return null;
  return isValidCandidateName(name) ? null : "1〜50文字で入力してください。";
}

export type CreateOutcome =
  | { kind: "created" }
  | { kind: "unauthenticated" }
  | { kind: "rejected"; message: string }
  | { kind: "failed" };

/** 断りの理由として入力欄の下に出す code（窓口の message をそのまま出す） */
const SHOWN: readonly ErrorCode[] = [
  "invalid_name",
  "duplicate_name",
  "candidate_limit",
  "poll_closed",
  "employee_inactive",
  "rate_limited",
];

/** 窓口の返事（HTTP の状態と code）を画面の結果に */
export function createOutcomeOf(status: number, code: ErrorCode | null, message: string | null): CreateOutcome {
  if (status === 201) return { kind: "created" };
  if (status === 401) return { kind: "unauthenticated" };
  if (code && SHOWN.includes(code) && message) return { kind: "rejected", message };
  return { kind: "failed" };
}
