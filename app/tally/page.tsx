import { Suspense } from "react";
import { AppShell } from "@/forma/design-system/fos/layout";
import { Notice } from "@/forma/design-system/fos/Notice";
import { requireUser } from "@/forma/modules/login";
import { TallyBoard } from "@/components/lunch/TallyBoard";
import { db } from "@/lib/db";
import { API_ERRORS } from "@/lib/lunch/api-error";
import { ensureEmployee } from "@/lib/lunch/employee";
import { tallyToday, type TallyResponse } from "@/lib/lunch/today";

// S02 今日の集計（TRAAND-DL-012#3・TRAAND-DL-013）。最初の数はサーバーで数えて渡し、その後は画面が窓口から読み直す。
// ログインした人と DB を読む所は <Suspense> の中に置く（cacheComponents）。
export default function TallyPage() {
  return (
    <Suspense fallback={null}>
      <TallyContent />
    </Suspense>
  );
}

async function TallyContent() {
  const user = await requireUser();
  const { employee } = await ensureEmployee(db(), user.id);
  const initial: TallyResponse | null =
    employee.status === "active" ? await tallyToday(db()).catch(() => null) : null;
  return (
    <AppShell
      product={{ name: "試しの回 2026-12-08", href: "/" }}
      nav={[
        { id: "vote", label: "投票", href: "/", pinned: true },
        { id: "tally", label: "集計", href: "/tally", pinned: true },
      ]}
      current="tally"
      account={{ name: "自分", email: user.email, href: "/me" }}
      signOut={{ label: "ログアウトする", action: "/auth/logout" }}
    >
      {employee.status === "active" ? (
        <TallyBoard initial={initial} />
      ) : (
        <Notice status="stop">{API_ERRORS.employee_inactive.message}</Notice>
      )}
    </AppShell>
  );
}
