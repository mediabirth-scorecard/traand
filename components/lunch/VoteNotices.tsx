import { Notice } from "@/forma/design-system/fos/Notice";
import type { PollStatus } from "@/lib/lunch/access";
import { ballotNotice, VOTE_TEXT } from "@/lib/lunch/ballot";
import { POLL_STATUS_LABEL } from "@/lib/lunch/tally-view";

// S01 投票（TRAAND-DL-012#2）の上の帯と知らせ（業務ルール17「知らせ」）。
// 結果は画面の表示だけで伝える（メール・チャットは送らない）。保存されたら「投票しました」を出す。
// 締め切りの 11:30 になったら帯のラベルを「締切済み」にし、投票済み・締め切り・受付前の理由を帯に出す。

type Props = { status: PollStatus; hasVoted: boolean; done: boolean; error: string | null };

export function VoteNotices({ status, hasVoted, done, error }: Props) {
  const notice = done ? null : ballotNotice(status, hasVoted);
  return (
    <>
      <p>{POLL_STATUS_LABEL[status]}</p>
      {done ? <Notice status="done">{VOTE_TEXT.voted}</Notice> : null}
      {notice ? <Notice status={status === "closed" ? "stop" : "caution"}>{notice}</Notice> : null}
      {error ? <Notice status="stop">{error}</Notice> : null}
    </>
  );
}
