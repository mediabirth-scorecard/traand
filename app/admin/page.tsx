import { Suspense } from "react";
import { AppShell } from "@/forma/design-system/fos/layout";
import { Notice } from "@/forma/design-system/fos/Notice";
import { Table } from "@/forma/design-system/fos/Table";
import { Button } from "@/forma/design-system/fos/Button";
import { Field } from "@/forma/design-system/fos/Field";
import { Skeleton } from "@/forma/design-system/Skeleton";
import { requireUser } from "@/forma/modules/login";
import { db } from "@/lib/db";
import { API_ERRORS } from "@/lib/lunch/api-error";
import { canViewIdentities, type Role } from "@/lib/lunch/access";
import { searchEmployees, listAccessLogs, normalizeQuery, ADMIN_LIST_LIMIT, ACCESS_LOG_LIMIT } from "@/lib/lunch/admin-employees";
import { ensureEmployee } from "@/lib/lunch/employee";

// 運営用の管理画面（最小限）。総務部長だけが、利用者の識別子で検索し、役割と状態を確かめられる（TRAAND-DL-007 ⑥ 権限表）。
// 止める・役割を変える操作は置かない（状態は認証が通らなくなったときに自動で inactive になる。役割は決められた手順で変える）。
const ROLE_LABEL: Record<Role, string> = { employee: "社員", general_affairs: "総務部", general_affairs_chief: "総務部長" };

export default function AdminPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  return (
    <Suspense fallback={<Skeleton shape="line" count={3} />}>
      <AdminContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminContent({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const user = await requireUser();
  const { q } = await searchParams;
  const query = normalizeQuery(Array.isArray(q) ? q[0] : q);
  const { employee } = await ensureEmployee(db(), user.id);
  const allowed = employee.status === "active" && canViewIdentities(employee);
  const rows = allowed ? await searchEmployees(db(), employee, query).catch(() => null) : null;
  const logs = allowed ? await listAccessLogs(db(), employee).catch(() => null) : null;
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
      {!allowed ? (
        <Notice status="stop">この画面は総務部長だけが開けます。</Notice>
      ) : rows === null ? (
        <Notice status="stop">{API_ERRORS.internal_error.message}</Notice>
      ) : (
        <>
          <form method="get" action="/admin">
            <Field label="利用者の識別子" name="q" defaultValue={query} maxLength={64} />
            <Button type="submit" variant="primary">
              検索する
            </Button>
          </form>
          {rows.length === 0 ? (
            <Notice status="idle">該当する利用者はいません</Notice>
          ) : (
            <Table
              caption={`利用者の状態（最大${ADMIN_LIST_LIMIT}件）`}
              rowHeader="subject"
              columns={[
                { key: "subject", label: "識別子", type: "code" },
                { key: "role", label: "役割", render: (r) => ROLE_LABEL[r.role] },
                {
                  key: "status",
                  label: "状態",
                  type: "status",
                },
              ]}
              rows={rows.map((r) => ({
                ...r,
                status: r.status === "active" ? { status: "done" as const, label: "使える" } : { status: "stop" as const, label: "使えない" },
              }))}
            />
          )}
          {logs === null ? (
            <Notice status="stop">アクセス記録を読み込めませんでした</Notice>
          ) : logs.length > 0 ? (
            <Table
              caption={`アクセス記録（新しい順・最大${ACCESS_LOG_LIMIT}件）`}
              rowHeader="employeeId"
              columns={[
                { key: "employeeId", label: "識別子", type: "code" },
                { key: "action", label: "操作" },
                { key: "createdAt", label: "日時" },
              ]}
              rows={logs}
            />
          ) : (
            <Notice status="idle">アクセス記録はまだありません</Notice>
          )}
        </>
      )}
    </AppShell>
  );
}
