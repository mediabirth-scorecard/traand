import { Suspense } from "react";
import { AppShell } from "@/forma/design-system/fos/layout";
import { Notice } from "@/forma/design-system/fos/Notice";
import { Skeleton } from "@/forma/design-system/Skeleton";
import { requireUser } from "@/forma/modules/login";
import { VoteBoard } from "@/components/lunch/VoteBoard";
import { db } from "@/lib/db";
import { API_ERRORS } from "@/lib/lunch/api-error";
import { ballotToday, VOTE_TEXT, type Ballot } from "@/lib/lunch/ballot";
import { ensureEmployee } from "@/lib/lunch/employee";
import { listCandidates } from "@/lib/lunch/candidates";
import type { ManageLists } from "@/lib/lunch/candidate-manage";

// 最初の画面 S01 投票（TRAAND-DL-012#1・#2、TRAAND-DL-013）。今日の状態と候補はサーバーで読んで渡し、
// 投票は画面が窓口（POST /api/polls/today/votes）へ送る。ログインした人と DB を読む所は <Suspense> の中に置く（cacheComponents）。
export default function Home() {
  return (
    <Suspense fallback={<Skeleton shape="line" count={4} />}>
      <VoteContent />
    </Suspense>
  );
}

async function VoteContent() {
  const user = await requireUser();
  const { employee } = await ensureEmployee(db(), user.id);
  const ballot: Ballot | null = employee.status === "active" ? await ballotToday(db(), employee).catch(() => null) : null;
  // 候補の行の「消す」「戻す」の印（読めなければ出さない。投票は続けてできる）
  const manage: ManageLists | null = ballot
    ? await listCandidates(db(), employee)
        .then((l) => ({ candidates: l.candidates, removed: l.removed }))
        .catch(() => null)
    : null;
  return (
    <AppShell
      product={{ name: "試しの回 2026-12-08", href: "/" }}
      nav={[
        { id: "vote", label: "投票", href: "/", pinned: true },
        { id: "tally", label: "集計", href: "/tally", pinned: true },
      ]}
      current="vote"
      account={{ name: "自分", email: user.email, href: "/me" }}
      signOut={{ label: "ログアウトする", action: "/auth/logout" }}
    >
      {employee.status !== "active" ? (
        <Notice status="stop">{API_ERRORS.employee_inactive.message}</Notice>
      ) : ballot ? (
        <VoteBoard initial={ballot} manage={manage} />
      ) : (
        <Notice status="stop">{VOTE_TEXT.failed}</Notice>
      )}
    </AppShell>
  );
}
