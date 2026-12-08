import { Suspense } from "react";
import { AppShell, FaceHome, type SlotState, type StreamItem } from "@/forma/design-system/fos/layout";
import { requireUser } from "@/forma/modules/login";
import { countNotifications, listNotifications, notificationText } from "@/forma/modules/notifications";
import { getProfile } from "@/forma/modules/profile";
import { db } from "@/lib/db";

// ホーム（顔の画面）。形は FOS デザインシステム第18版の画面の型：AppShell（行き先）＋ FaceHome（土の地のヒーロー・新しい通知の並び）。
// 主役の数字は本人の「今日の通知」の件数（数える問い合わせ countNotifications で、上限なしに数える）。並びは新しい通知5つで、言葉は通知の部品の対応表（notificationText）。
// どれも本人の行を読んだ本当の値（作り物の数字は出さない）。まだ読んでいない数は、既読にする道（通知の一覧の画面）を作るまで出さない。
// プロダクトは、作る物の数字（次の予約まで何日・今日の予約など）を hero.metric と board に足し、自分の通知の種類の言葉を notificationText の前に引く。
// ログインした人と DB を読む所は <Suspense> の中に置く（cacheComponents では、外に置くと組み立て（next build）が止まる。#1062）
export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeContent />
    </Suspense>
  );
}

const STREAM_MAX = 5;
const READ_FAILED = "通知を読めませんでした。画面を読み直してください。";

// DB の日時の文字（「2026-10-22 04:05:00.1+00」）を時刻に
const toDate = (at: string) => new Date(at.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00"));
const JST = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** 日時を「10-22 13:05」（日本の時刻・等幅で桁がそろう形）に */
function shortTime(at: string): string {
  const date = toDate(at);
  if (Number.isNaN(date.getTime())) return at.slice(5, 16);
  const p = Object.fromEntries(JST.formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

async function HomeContent() {
  const user = await requireUser();
  // 名前と通知は別々に読む（通知が読めなくても名前は出す）
  const profile = await db()
    .begin((tx) => getProfile(tx, user.id))
    .catch(() => null);
  const notes = await db()
    .begin(async (tx) => ({ counts: await countNotifications(tx, user.id), latest: await listNotifications(tx, user.id, STREAM_MAX) }))
    .catch(() => null);
  const name = profile?.name ?? null;

  const metric: SlotState<{ value: number; unit?: string; label: string }> = notes
    ? { kind: "ready", data: { value: notes.counts.today, unit: "件", label: "今日の通知" } }
    : { kind: "error", message: READ_FAILED };
  const stream: SlotState<StreamItem[]> = !notes
    ? { kind: "error", message: READ_FAILED }
    : notes.latest.length === 0
      ? { kind: "empty", label: "通知", unit: "件", status: "done" }
      : { kind: "ready", data: notes.latest.map((n): StreamItem => ({ id: n.id, status: "idle", text: notificationText(n.kind), at: shortTime(n.createdAt) })) };

  return (
    <AppShell
      product={{ name: "試しの回 2026-12-08", href: "/" }}
      nav={[
        { id: "home", label: "ホーム", href: "/", pinned: true },
        { id: "me", label: "自分", href: "/me", pinned: true },
      ]}
      current="home"
      account={{ name: name ?? "自分", email: user.email, href: "/me" }}
      signOut={{ label: "ログアウトする", action: "/auth/logout" }}
    >
      <FaceHome
        hero={{
          tone: "sand",
          lead: "試しの回 2026-12-08",
          sub: name ?? undefined,
          pattern: "golden",
          metric,
          action: { label: "名前と通知を変える", href: "/me", form: "button" },
        }}
        stream={{ title: "新しい通知", state: stream }}
      />
    </AppShell>
  );
}
