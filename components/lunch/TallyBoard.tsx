"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, buttonClassName } from "@/forma/design-system/fos/Button";
import { EmptyState } from "@/forma/design-system/fos/EmptyState";
import { Notice } from "@/forma/design-system/fos/Notice";
import { Table, type TableColumn } from "@/forma/design-system/fos/Table";
import type { TallyResponse } from "@/lib/lunch/today";
import { POLL_STATUS_LABEL, PURPOSE_LINE, TALLY_TEXT, tallyView, type TallyLine } from "@/lib/lunch/tally-view";

// S02 今日の集計（TRAAND-DL-012#3）。数えるのはサーバー（GET /api/polls/today/tally）で、画面は数を描くだけ。
// 投票のたびに数字が変わるよう、開いている間は3秒ごとに読み直し、変わった数字だけを入れ替える（画面全体は描き直さない）。

export const TALLY_POLL_MS = 3000;

const columns: TableColumn<TallyLine>[] = [
  { key: "rank", label: "順位", type: "num" },
  { key: "name", label: "候補", render: (l) => (l.top ? <strong>{l.name}</strong> : l.name) },
  { key: "votes", label: "得票数", type: "num" },
];

type Props = { initial: TallyResponse | null; fetcher?: typeof fetch };

export function TallyBoard({ initial, fetcher }: Props) {
  const [data, setData] = useState<TallyResponse | null>(initial);
  const [failed, setFailed] = useState(initial === null);
  const busy = useRef(false);

  const load = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const res = await (fetcher ?? fetch)("/api/polls/today/tally", { cache: "no-store" });
      if (res.status === 401) {
        window.location.assign("/login");
        return;
      }
      if (!res.ok) throw new Error("tally_failed");
      setData((await res.json()) as TallyResponse);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
    }
  }, [fetcher]);

  useEffect(() => {
    const timer = setInterval(() => void load(), TALLY_POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  const view = data ? tallyView(data.rows) : null;

  return (
    <section aria-labelledby="tally-title">
      <h1 id="tally-title">今日の集計</h1>
      {data ? <p>{POLL_STATUS_LABEL[data.status]}</p> : null}
      {failed ? (
        <Notice status="stop">{TALLY_TEXT.loadFailed}</Notice>
      ) : null}
      {view && view.noVotes && view.lines.length > 0 ? <p>{TALLY_TEXT.noVotes}</p> : null}
      {view && view.lines.length > 0 ? (
        <Table caption="候補ごとの得票数と順位" captionHidden columns={columns} rows={view.lines} rowKey={(l) => l.key} rowHeader="name" />
      ) : view ? (
        <EmptyState label={TALLY_TEXT.noCandidates} />
      ) : null}
      <p>
        {failed ? (
          <Button variant="primary" onClick={() => void load()}>
            {TALLY_TEXT.reload}
          </Button>
        ) : null}{" "}
        <Link href="/" className={buttonClassName({ variant: "quiet" })}>
          {TALLY_TEXT.backToVote}
        </Link>
      </p>
      <p>{PURPOSE_LINE}</p>
    </section>
  );
}
