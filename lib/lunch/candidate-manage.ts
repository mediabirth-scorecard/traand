import type { ErrorCode } from "@/lib/lunch/api-error";
import type { CandidateItem } from "@/lib/lunch/candidates";

// S01 の候補の行の「消す」「戻す」（docs/copy-list.md 2.）。確かめはサーバーの窓口
// （DELETE /api/candidates/{id}・POST /api/candidates/{id}:restore）が行い、画面は楽観的に動かして、断られたら戻す。

export const MANAGE_TEXT = {
  remove: "消す",
  restore: "戻す",
  removedTitle: "消した候補",
  failed: "処理できませんでした。もう一度お試しください。",
} as const;

export type ManageLists = { candidates: CandidateItem[]; removed: CandidateItem[] };

export type ManageOutcome = { kind: "done" } | { kind: "unauthenticated" } | { kind: "rejected"; message: string };

/** 窓口の道（:restore の字面は窓口の振り分けと同じ） */
export function removePath(id: string): string {
  return `/api/candidates/${id}`;
}
export function restorePath(id: string): string {
  return `/api/candidates/${id}:restore`;
}

/** 窓口の返事を画面の結果に（断りは窓口の message をそのまま出す） */
export function manageOutcomeOf(status: number, code: ErrorCode | null, message: string | null): ManageOutcome {
  if (status === 200) return { kind: "done" };
  if (status === 401 || code === "unauthenticated") return { kind: "unauthenticated" };
  return { kind: "rejected", message: message ?? MANAGE_TEXT.failed };
}

/** 消した後の並び（使える候補から外し、消した候補へ移す。戻す印はサーバーの答えで置きかえる） */
export function afterRemove(lists: ManageLists, id: string, updated?: CandidateItem): ManageLists {
  const item = lists.candidates.find((c) => c.id === id);
  if (!item) return lists;
  const moved: CandidateItem = updated ?? { ...item, status: "removed", can_remove: false, can_restore: true };
  return { candidates: lists.candidates.filter((c) => c.id !== id), removed: [...lists.removed, moved] };
}

/** 戻した後の並び（消した候補から外し、使える候補へ戻す。並びは元の順を保つため order で並べ直す） */
export function afterRestore(lists: ManageLists, id: string, order: string[], updated?: CandidateItem): ManageLists {
  const item = lists.removed.find((c) => c.id === id);
  if (!item) return lists;
  const moved: CandidateItem = updated ?? { ...item, status: "active", can_remove: true, can_restore: false };
  const rank = (c: CandidateItem) => {
    const i = order.indexOf(c.id);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  const candidates = [...lists.candidates, moved].sort((a, b) => rank(a) - rank(b));
  return { candidates, removed: lists.removed.filter((c) => c.id !== id) };
}
