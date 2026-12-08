import type postgres from "postgres";
import { z } from "zod";
import { writeAudit } from "@/forma/modules/audit-log";

// 基本モジュール「プロフィール」（FORMA の倉庫から取り込んだもの。書き換えない）
// 自分の名前・アイコンの写真・通知の受け取り方。読み書きは本人の行だけ。名前・写真の中身は監査ログに入れない
// 1.2.0：画面（profile-form.tsx）を FOS デザインシステム第18版の画面の型（FormPage）と部品（Field・Switch・Button）で組み直した（FORMA の計画 PR-4）。
//        言葉・窓口・押した直後に変えて失敗したら戻す動きは同じ。名前は下の保存の帯の「保存する」で保存する
export const PROFILE_MODULE_VERSION = "1.2.0";

export type Profile = { name: string | null; avatarPath: string | null; notifyMail: boolean; version: number };

export const PROFILE_NAME_MAX = 40;
export const profileNameSchema = z
  .string()
  .trim()
  .min(1, "名前を入れてください。")
  .max(PROFILE_NAME_MAX, `名前は ${PROFILE_NAME_MAX} 字までにしてください。`)
  .regex(/^[^\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+$/u, "名前に使えない文字があります。");

export class ProfileConflictError extends Error {}

type Row = { name: string | null; avatar_path: string | null; notify_mail: boolean; version: number };
const present = (r: Row | undefined): Profile =>
  r ? { name: r.name, avatarPath: r.avatar_path, notifyMail: r.notify_mail, version: r.version } : { name: null, avatarPath: null, notifyMail: true, version: 0 };

export async function getProfile(tx: postgres.TransactionSql, userId: string): Promise<Profile> {
  const [row] = await tx<Row[]>`select name, avatar_path, notify_mail, version from app.profiles where user_id = ${userId}`;
  return present(row);
}

// 版（version）が読んだときと同じときだけ書き換える（違えば ProfileConflictError）。初めての人は版 0 から
async function update(
  tx: postgres.TransactionSql,
  userId: string,
  version: number,
  change: Partial<{ name: string; avatar_path: string | null; notify_mail: boolean }>,
): Promise<Profile> {
  await tx`insert into app.profiles (user_id, version) values (${userId}, 0) on conflict (user_id) do nothing`;
  const [current] = await tx<Row[]>`select name, avatar_path, notify_mail, version from app.profiles where user_id = ${userId} for update`;
  if (!current || current.version !== version) throw new ProfileConflictError("version");
  const next = { name: current.name, avatar_path: current.avatar_path, notify_mail: current.notify_mail, ...change };
  const [row] = await tx<Row[]>`
    update app.profiles set name = ${next.name}, avatar_path = ${next.avatar_path}, notify_mail = ${next.notify_mail}, version = version + 1
    where user_id = ${userId} returning name, avatar_path, notify_mail, version`;
  return present(row);
}

export async function saveName(tx: postgres.TransactionSql, userId: string, version: number, name: string): Promise<Profile> {
  const out = await update(tx, userId, version, { name: profileNameSchema.parse(name) });
  await writeAudit(tx, { actorId: userId, actorKind: "user", action: "profile.name", target: `user:${userId}`, after: { name_changed: true } });
  return out;
}

export async function setAvatarPath(tx: postgres.TransactionSql, userId: string, version: number, path: string | null): Promise<{ profile: Profile; before: string | null }> {
  const before = (await getProfile(tx, userId)).avatarPath;
  const profile = await update(tx, userId, version, { avatar_path: path });
  await writeAudit(tx, { actorId: userId, actorKind: "user", action: path ? "profile.avatar_set" : "profile.avatar_removed", target: `user:${userId}`, after: { has_avatar: path !== null } });
  return { profile, before };
}

export async function setNotifyMail(tx: postgres.TransactionSql, userId: string, version: number, on: boolean): Promise<Profile> {
  const out = await update(tx, userId, version, { notify_mail: on });
  await writeAudit(tx, { actorId: userId, actorKind: "user", action: "profile.notify_mail", target: `user:${userId}`, after: { notify_mail: on } });
  return out;
}

/** 本人がメールで受け取るか（止めていれば false。画面の通知はいつも出す） */
export async function wantsMail(tx: postgres.TransactionSql, userId: string): Promise<boolean> {
  return (await getProfile(tx, userId)).notifyMail;
}

/**
 * プロダクトがメールを送るときは、必ずこの関数を通す（直に送る口を作らない。CLAUDE.md の「基本モジュール」）。
 * 本人がメールを止めていれば send を呼ばずに false を返す。送ったら true
 */
export async function sendMailIfWanted(tx: postgres.TransactionSql, userId: string, send: () => Promise<void>): Promise<boolean> {
  if (!(await wantsMail(tx, userId))) return false;
  await send();
  return true;
}

export * from "./avatar-image";
