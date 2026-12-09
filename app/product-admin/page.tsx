import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AppShell } from "@/forma/design-system/fos/layout";
import { Notice } from "@/forma/design-system/fos/Notice";
import { Skeleton } from "@/forma/design-system/Skeleton";
import { requireUser } from "@/forma/modules/login";
import { productAdminOf } from "@/forma/modules/product-admin";
import { PRODUCT_ADMIN_TEXT, productAdminScreenFor } from "@/lib/lunch/product-admin-screen";

// プロダクトの管理者だけが入れる最小の画面。判定はサーバーと DB（倉庫の product-admin）。
// 管理者でなければ「見つからない」にする（管理者だけの物があることも見せない）。中身の作り込みはしない。
export default function ProductAdminPage() {
  return (
    <Suspense fallback={<Skeleton shape="line" count={2} />}>
      <ProductAdminContent />
    </Suspense>
  );
}

async function ProductAdminContent() {
  const user = await requireUser();
  const screen = await productAdminScreenFor({ currentUser: async () => user, productAdminOf });
  if (screen !== "admin") notFound();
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
      <section aria-labelledby="product-admin-title">
        <h1 id="product-admin-title">{PRODUCT_ADMIN_TEXT.title}</h1>
        <Notice status="idle">{PRODUCT_ADMIN_TEXT.lead}</Notice>
      </section>
    </AppShell>
  );
}
