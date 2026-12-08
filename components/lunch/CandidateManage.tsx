"use client";

import { useState } from "react";
import { Button } from "@/forma/design-system/fos/Button";
import { Notice } from "@/forma/design-system/fos/Notice";
import type { ErrorCode } from "@/lib/lunch/api-error";
import type { CandidateItem } from "@/lib/lunch/candidates";
import {
  afterRemove,
  afterRestore,
  manageOutcomeOf,
  MANAGE_TEXT,
  removePath,
  restorePath,
  type ManageLists,
} from "@/lib/lunch/candidate-manage";

// S01 の候補の行の「消す」「戻す」（TRAAND-DL-008「候補を消す・戻せる人」「候補を消せる条件と戻せる期間」）。
// ボタンはサーバーが返した can_remove・can_restore の行にだけ出す（判定はサーバーと DB が行う）。
// 押したらその場で並びを動かし（楽観的な表示）、断られたら元に戻して理由を出す。

type Props = {
  lists: ManageLists;
  order: string[];
  onLists: (next: ManageLists) => void;
  fetcher?: typeof fetch;
};

type Answer = { candidate?: CandidateItem; error?: { code?: ErrorCode; message?: string } } | null;

export function CandidateManage({ lists, order, onLists, fetcher }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(id: string, kind: "remove" | "restore") {
    if (busy) return;
    const before = lists;
    setBusy(id);
    setError(null);
    onLists(kind === "remove" ? afterRemove(before, id) : afterRestore(before, id, order));
    try {
      const res = await (fetcher ?? fetch)(kind === "remove" ? removePath(id) : restorePath(id), {
        method: kind === "remove" ? "DELETE" : "POST",
      });
      const body = (await res.json().catch(() => null)) as Answer;
      const outcome = manageOutcomeOf(res.status, body?.error?.code ?? null, body?.error?.message ?? null);
      if (outcome.kind === "done") {
        const updated = body?.candidate;
        onLists(kind === "remove" ? afterRemove(before, id, updated) : afterRestore(before, id, order, updated));
      } else {
        onLists(before);
        if (outcome.kind === "unauthenticated") window.location.assign("/login");
        else setError(outcome.message);
      }
    } catch {
      onLists(before);
      setError(MANAGE_TEXT.failed);
    } finally {
      setBusy(null);
    }
  }

  const removable = lists.candidates.filter((c) => c.can_remove);
  if (removable.length === 0 && lists.removed.length === 0 && !error) return null;

  return (
    <div>
      {error ? <Notice status="stop">{error}</Notice> : null}
      {removable.length > 0 ? (
        <ul aria-label={MANAGE_TEXT.remove}>
          {removable.map((c) => (
            <li key={c.id}>
              {c.name}{" "}
              <Button variant="quiet" size="sm" disabled={busy !== null} busy={busy === c.id} onClick={() => void run(c.id, "remove")}>
                {MANAGE_TEXT.remove}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {lists.removed.length > 0 ? (
        <>
          <h2>{MANAGE_TEXT.removedTitle}</h2>
          <ul aria-label={MANAGE_TEXT.removedTitle}>
            {lists.removed.map((c) => (
              <li key={c.id}>
                {c.name}{" "}
                <Button
                  variant="quiet"
                  size="sm"
                  disabled={busy !== null || !c.can_restore}
                  busy={busy === c.id}
                  onClick={() => void run(c.id, "restore")}
                >
                  {MANAGE_TEXT.restore}
                </Button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
