import { Suspense } from "react";
import { AppShell } from "@/forma/design-system/fos/layout";
import { requireUser } from "@/forma/modules/login";
import { getProfile } from "@/forma/modules/profile";
import { ProfileForm } from "@/forma/modules/profile/profile-form";
import { avatarUrl } from "@/forma/modules/profile/storage";
import { db } from "@/lib/db";

// 自分：名前・アイコンの写真・通知の受け取り方（FORMA の基本モジュール「プロフィール」）。
// 形は FOS デザインシステム第18版の画面の型：AppShell focus（入力の途中。行き先を隠し、上の帯に名前と「ホームへ戻る」だけ）＋ FormPage（ProfileForm が描く）。
// ログインした人と DB を読む所は <Suspense> の中に置く（cacheComponents では、外に置くと組み立て（next build）が止まる。#1062）
export default function MePage() {
  return (
    <Suspense fallback={null}>
      <MeContent />
    </Suspense>
  );
}

async function MeContent() {
  const user = await requireUser();
  const profile = await db().begin((tx) => getProfile(tx, user.id));
  const url = await avatarUrl(profile.avatarPath).catch(() => null);
  return (
    <AppShell variant="focus" product={{ name: "試しの回 2026-12-08", href: "/" }} exit={{ label: "ホームへ戻る", href: "/" }}>
      <ProfileForm email={user.email} initial={{ name: profile.name, avatarUrl: url, notifyMail: profile.notifyMail, version: profile.version }} />
    </AppShell>
  );
}
