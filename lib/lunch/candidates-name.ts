// 候補の名前の決まり（TRAAND-DL-008「候補の名前」・docs/api-spec.md 3.4）。画面とサーバーで同じ物を使う。
// 前後の空白を除いてから、文字（Unicode のコードポイント）で数えて 1〜50文字。

export const CANDIDATE_NAME_MAX = 50;

/** 名前の長さ（Unicode のコードポイントで数える） */
export function nameLength(name: string): number {
  return [...name].length;
}

/** 名前が 1〜50文字か（前後の空白を除いた後で数える） */
export function isValidCandidateName(name: string): boolean {
  const n = nameLength(name.trim());
  return n >= 1 && n <= CANDIDATE_NAME_MAX;
}
