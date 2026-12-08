import { Suspense } from "react";
import { AppShell } from "@/forma/design-system/fos/layout";
import { Notice } from "@/forma/design-system/fos/Notice";
import { Skeleton } from "@/forma/design-system/Skeleton";
import { requireUser } from "@/forma/modules/login";
import { CandidateForm, type CandidateFormInitial } from "@/components/lunch/CandidateForm";
import { db } from "@/lib/db";
import { API_ERRORS } from "@/lib/lunch/api-error";
import { listCandidates } from "@/lib/lunch/candidates";
import { ensureEmployee } from "@/lib/lunch/employee";
import { pollToday } from "@/lib/lunch/today";

// S03 候補の登録（TRAAND-DL-012#4・TRAAND-DL-013）。今日の状態と登録済みの候補はサーバーで読んで渡し、
// 登録は画面が窓口（POST /api/polls/today/candidates）へ送る。ログインした人と DB を読む所は <Suspense> の中に置く（cacheComponents）。
export default function CandidatesPage() {
  return (
    <Suspense fallback={<Skeleton shape="line" count={3} />}>
      <CandidateContent />
    </Suspense>
  );
}

async function CandidateContent() {
  const user = await requireUser();
  const { employee } = await ensureEmployee(db(), user.id);
  let initial: CandidateFormInitial | null = null;
  if (employee.status === "active") {
    const listed = await listCandidates(db(), employee).catch(() => null);
    if (listed) {
      initial = { status: listed.status, names: listed.candidates.map((c) => c.name) };
    } else {
      // 候補の一覧を読めなくても、登録は入力欄から続けてできる（一部だけ）
      const poll = await pollToday(db(), employee).catch(() => null);
      initial = poll ? { status: poll.status, names: null } : null;
    }
  }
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
      ) : initial ? (
        <CandidateForm initial={initial} />
      ) : (
        <Notice status="stop">{API_ERRORS.internal_error.message}</Notice>
      )}
    </AppShell>
  );
}
