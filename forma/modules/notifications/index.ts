import type postgres from "postgres";
import { writeAudit } from "@/forma/modules/audit-log";

// 基本モジュール「通知」（FORMA の倉庫から取り込んだもの。書き換えない）
// 1.1.0：通知の種類を画面の言葉に替える対応表（notificationText。中の名前は画面に出さない）と、件数を数える問い合わせ（countNotifications）を足した（FORMA の計画 PR-4）
export const NOTIFICATIONS_MODULE_VERSION = "1.1.0";

export type Notification = { id: string; kind: string; targetRef: string; readAt: string | null; createdAt: string };

export async function notify(tx: postgres.TransactionSql, input: { userId: string; kind: string; targetRef: string }): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into app.notifications (user_id, kind, target_ref) values (${input.userId}, ${input.kind}, ${input.targetRef}) returning id`;
  await writeAudit(tx, { actorId: null, actorKind: "system", action: "notification.create", target: `notification:${row.id}`, after: { kind: input.kind } });
  return row.id;
}

export async function listNotifications(tx: postgres.TransactionSql, userId: string, limit = 50): Promise<Notification[]> {
  const rows = await tx<{ id: string; kind: string; target_ref: string; read_at: string | null; created_at: string }[]>`
    select id, kind, target_ref, read_at::text, created_at::text from app.notifications
    where user_id = ${userId} order by created_at desc limit ${limit}`;
  return rows.map((r) => ({ id: r.id, kind: r.kind, targetRef: r.target_ref, readAt: r.read_at, createdAt: r.created_at }));
}

// 本人の通知だけを既読にできる
export async function markRead(tx: postgres.TransactionSql, userId: string, id: string): Promise<boolean> {
  const rows = await tx`update app.notifications set read_at = now() where id = ${id} and user_id = ${userId} and read_at is null returning id`;
  if (rows.length > 0) await writeAudit(tx, { actorId: userId, actorKind: "user", action: "notification.read", target: `notification:${id}` });
  return rows.length > 0;
}

/**
 * 通知の種類（kind）→ 画面に出す言葉。中の名前（approval.requested など）は画面に出さない。
 * ひな形の部品が作る種類（承認の流れ：forma/modules/approvals）を持つ。プロダクトが種類を足すときは、画面の側で notificationText の前に自分の対応を引く
 */
export const NOTIFICATION_TEXT: Readonly<Record<string, string>> = {
  "approval.requested": "承認の依頼が届きました",
  "approval.approved": "申請が承認されました",
  "approval.sent_back": "申請が差し戻されました",
};
/** 知らない種類の言葉（中の名前を出さない） */
export const NOTIFICATION_TEXT_FALLBACK = "お知らせが届きました";

export function notificationText(kind: string): string {
  return Object.hasOwn(NOTIFICATION_TEXT, kind) ? NOTIFICATION_TEXT[kind] : NOTIFICATION_TEXT_FALLBACK;
}

/** 本人の通知の件数（上限なしで数える）。today は日本の日付で今日の分 */
export async function countNotifications(tx: postgres.TransactionSql, userId: string): Promise<{ total: number; unread: number; today: number }> {
  const [row] = await tx<{ total: number; unread: number; today: number }[]>`
    select count(*)::int as total,
           (count(*) filter (where read_at is null))::int as unread,
           (count(*) filter (where created_at >= (date_trunc('day', now() at time zone 'Asia/Tokyo') at time zone 'Asia/Tokyo')))::int as today
    from app.notifications where user_id = ${userId}`;
  return { total: row?.total ?? 0, unread: row?.unread ?? 0, today: row?.today ?? 0 };
}
