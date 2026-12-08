"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, buttonClassName } from "@/forma/design-system/fos/Button";
import { ChoiceGroup } from "@/forma/design-system/fos/Choice";
import { EmptyState } from "@/forma/design-system/fos/EmptyState";
import { Notice } from "@/forma/design-system/fos/Notice";
import type { ErrorCode } from "@/lib/lunch/api-error";
import { ballotNotice, canVoteNow, voteOutcomeOf, VOTE_TEXT, type Ballot } from "@/lib/lunch/ballot";
import { POLL_STATUS_LABEL, PURPOSE_LINE } from "@/lib/lunch/tally-view";

// S01 投票（TRAAND-DL-012#2）。候補を1つ選んで「投票する」。確かめはサーバー（POST /api/polls/today/votes）が行い、
// 画面は結果を出すだけ。保存されたら「投票しました」を出して集計（S02）へ移る（TRAAND-DL-012#5）。
// 投票済み・締め切り・受付前は、窓口の返事か最初の状態から帯に出し、「投票する」を押せない表示にする。

export const CANDIDATE_PATH = "/candidates";

type Props = { initial: Ballot; fetcher?: typeof fetch };

export function VoteBoard({ initial, fetcher }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState(initial.status);
  const [hasVoted, setHasVoted] = useState(initial.has_voted);
  const [selected, setSelected] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const empty = initial.candidates.length === 0;
  const open = canVoteNow(status, hasVoted) && !done;
  const notice = done ? null : ballotNotice(status, hasVoted);

  async function submit() {
    if (!selected || !open || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await (fetcher ?? fetch)("/api/polls/today/votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidate_id: selected }),
      });
      const body = (await res.json().catch(() => null)) as { error?: { code?: ErrorCode; message?: string } } | null;
      const outcome = voteOutcomeOf(res.status, body?.error?.code ?? null, body?.error?.message ?? null);
      if (outcome.kind === "voted") {
        setDone(true);
        setHasVoted(true);
        router.push("/tally");
      } else if (outcome.kind === "unauthenticated") {
        window.location.assign("/login");
      } else if (outcome.kind === "already_voted") {
        setHasVoted(true);
      } else if (outcome.kind === "closed") {
        setStatus("closed");
      } else if (outcome.kind === "not_open") {
        setStatus("pending");
      } else {
        setError(VOTE_TEXT.failed);
      }
    } catch {
      setError(VOTE_TEXT.failed);
    } finally {
      setSending(false);
    }
  }

  return (
    <section aria-labelledby="vote-title">
      <h1 id="vote-title">{VOTE_TEXT.title}</h1>
      <p>{POLL_STATUS_LABEL[status]}</p>
      {done ? <Notice status="done">{VOTE_TEXT.voted}</Notice> : null}
      {notice ? <Notice status={status === "closed" ? "stop" : "caution"}>{notice}</Notice> : null}
      {error ? <Notice status="stop">{error}</Notice> : null}
      {empty ? (
        <EmptyState label={VOTE_TEXT.empty} />
      ) : (
        <ChoiceGroup
          label={VOTE_TEXT.choose}
          items={initial.candidates.map((c) => ({ value: c.id, label: c.name }))}
          value={selected}
          onChange={(v) => {
            if (!sending) setSelected(v);
          }}
        />
      )}
      <p>
        <Button variant="primary" disabled={!open || !selected || empty} busy={sending} onClick={() => void submit()}>
          {VOTE_TEXT.submit}
        </Button>{" "}
        <Link href="/tally" className={buttonClassName({ variant: "quiet" })}>
          {VOTE_TEXT.seeTally}
        </Link>{" "}
        <Link href={CANDIDATE_PATH} className={buttonClassName({ variant: empty ? "quiet" : "text" })}>
          {VOTE_TEXT.addCandidate}
        </Link>
      </p>
      <p>{PURPOSE_LINE}</p>
    </section>
  );
}
