"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, buttonClassName } from "@/forma/design-system/fos/Button";
import { Field } from "@/forma/design-system/fos/Field";
import { Notice } from "@/forma/design-system/fos/Notice";
import type { ErrorCode } from "@/lib/lunch/api-error";
import { canSubmitCandidate, CANDIDATE_TEXT, createOutcomeOf, localNameError } from "@/lib/lunch/candidate-form";
import { POLL_STATUS_LABEL, PURPOSE_LINE } from "@/lib/lunch/tally-view";
import type { PollStatus } from "@/lib/lunch/access";

// S03 候補の登録（TRAAND-DL-012#4）。名前を1つ入れて「候補を登録」。確かめはサーバー（POST /api/polls/today/candidates）が行い、
// 登録できたら投票の画面（S01）へ戻る（TRAAND-DL-012#5）。断られたときは入力した名前を残し、理由を入力欄の下に出す。

export type CandidateFormInitial = { status: PollStatus; names: string[] | null };

type Props = { initial: CandidateFormInitial; fetcher?: typeof fetch };

export function CandidateForm({ initial, fetcher }: Props) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const localError = localNameError(name);
  const enabled = canSubmitCandidate(name, sending) && !localError;

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (!enabled) return;
    setSending(true);
    setError(null);
    setFailed(false);
    try {
      const res = await (fetcher ?? fetch)("/api/polls/today/candidates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const body = (await res.json().catch(() => null)) as { error?: { code?: ErrorCode; message?: string } } | null;
      const outcome = createOutcomeOf(res.status, body?.error?.code ?? null, body?.error?.message ?? null);
      if (outcome.kind === "created") {
        router.push("/");
        return;
      }
      if (outcome.kind === "unauthenticated") window.location.assign("/login");
      else if (outcome.kind === "rejected") setError(outcome.message);
      else setFailed(true);
    } catch {
      setFailed(true);
    }
    setSending(false);
  }

  return (
    <section aria-labelledby="candidate-title">
      <h1 id="candidate-title">{CANDIDATE_TEXT.title}</h1>
      <p>{POLL_STATUS_LABEL[initial.status]}</p>
      <form onSubmit={(e) => void submit(e)} noValidate>
        <Field
          label={CANDIDATE_TEXT.label}
          placeholder={CANDIDATE_TEXT.hint}
          value={name}
          readOnly={sending}
          onChange={(e) => setName(e.target.value)}
          error={error ?? localError ?? undefined}
          autoComplete="off"
        />
        {failed ? <Notice status="stop">{CANDIDATE_TEXT.failed}</Notice> : null}
        <p>{CANDIDATE_TEXT.caution}</p>
        <p>
          <Button type="submit" variant="primary" disabled={!enabled && !sending} busy={sending}>
            {CANDIDATE_TEXT.submit}
          </Button>{" "}
          <Link href="/" className={buttonClassName({ variant: "text" })}>
            {CANDIDATE_TEXT.backToVote}
          </Link>
        </p>
        {name.trim().length === 0 ? <p>{CANDIDATE_TEXT.needName}</p> : null}
      </form>
      {initial.names === null ? (
        <Notice status="caution">{CANDIDATE_TEXT.partial}</Notice>
      ) : initial.names.length > 0 ? (
        <>
          <h2>{CANDIDATE_TEXT.listTitle}</h2>
          <ul>
            {initial.names.map((n, i) => (
              <li key={`${i}-${n}`}>{n}</li>
            ))}
          </ul>
        </>
      ) : null}
      <p>{PURPOSE_LINE}</p>
    </section>
  );
}
