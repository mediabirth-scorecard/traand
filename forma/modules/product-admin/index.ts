import { notFound } from "next/navigation";
import type postgres from "postgres";
import { writeAudit } from "@/forma/modules/audit-log";
import { allowedEmailOf, requireUser, type SignedInUser } from "@/forma/modules/login";
import { db } from "@/lib/db";
import { serverEnv } from "@/lib/env";

// 基本モジュール「プロダクトの管理者」（FORMA の倉庫から取り込んだもの。書き換えない）
// このプロダクトの管理者（オーナー）を決める。管理者だけの画面・窓口は、サーバーで requireProductAdmin（か productAdminOf）を通し、
// DB の policy では app.product_admins（本人の行だけ読める）を見る。画面で隠すだけにしない
// - 最初の1人：FORMA にこのプロダクトを登録したときの責任者のメール（FORMA が Vercel の環境変数 FORMA_PRODUCT_OWNER_EMAIL に置く）で
//   Google でログインした人を、まだ1人も立てていないときに1回だけ自動で立てる（FORMA の管理者 2026-10-26 の答え「責任者を最初の管理者に」）。
//   立てた後に管理者が0人に戻っても自動では立てない（FORMA の側で人が立て直す。FORMA の docs/provisioning.md）。
//   作り手は止めて聞かない・SQL の画面で insert しない・メールをマイグレーションに書かない
// - 2人目から：今の管理者が addProductAdmin で足す（DB のトリガーも、足す人が今の管理者かを確かめる）
// - メールの比べ方は「ログイン」の allowedEmailOf と同じ（ASCII の見える文字だけ・小文字にしてからちょうど同じ）。メールは監査ログに入れない
// - 検証の試しの人（1.1.0）：FORMA の画面の通しテスト（e2e-staging）の試しの人 inviter は、Vercel の検証（VERCEL_ENV が preview）でだけ管理者に立つ
//   （claimStagingInviterAdmin。DB の関数 app.claim_e2e_product_admin が、FORMA の印 app_metadata.forma_e2e・メールの名前・メールのログインだけ、を確かめ直す）。
//   本番（production）・手元では呼ばない。試しの人の行は最初の1人の決め方にも、2人目を足す人にも数えない（マイグレーション 0008 の頭の注記）
export const PRODUCT_ADMIN_MODULE_VERSION = "1.1.0";

// FORMA が置く環境変数の名前（秘密ではない。値は責任者の会社のメール）
export const OWNER_EMAIL_ENV = "FORMA_PRODUCT_OWNER_EMAIL";

type Tx = postgres.TransactionSql;

// 試しの人 inviter のメールの名前（部品「ログイン」の STAGING_TESTER_NAME のうち inviter だけ。invitee は管理者にしない）
export const STAGING_INVITER_NAME = /^forma-e2e-inviter-[a-z]{2,6}$/;

/** 検証（VERCEL_ENV が preview）で、メールが試しの人 inviter の形（許すドメイン・小文字）か。本番・手元では false。DB の関数も確かめ直す（純粋な関数） */
export function isStagingInviter(user: SignedInUser, vercelEnv: string | undefined, allowedDomain: string): boolean {
  if (vercelEnv !== "preview") return false;
  const domain = allowedDomain.trim().toLowerCase();
  const email = allowedEmailOf(user.email);
  if (domain === "" || email === null || email !== user.email) return false;
  const at = email.indexOf("@");
  return email.slice(at + 1) === domain && STAGING_INVITER_NAME.test(email.slice(0, at));
}

/** 責任者のメール（比べる形）。置いていない・形が違うときは null（だれも自動では立てない） */
export function ownerEmailFrom(env: Record<string, string | undefined> = process.env): string | null {
  return allowedEmailOf(env[OWNER_EMAIL_ENV]);
}

export async function isProductAdmin(tx: Tx, userId: string): Promise<boolean> {
  const rows = await tx`select 1 from app.product_admins where user_id = ${userId}`;
  return rows.length > 0;
}

/**
 * 最初の1人を立てる。ログインした人のメールが責任者のメールとちょうど同じで、管理者が1人も居ないときだけ。
 * DB の関数 app.claim_first_product_admin も、管理者が居ないこと・その人のメールが確かめ済みで Google の身元のメールと同じことを確かめる
 */
export async function claimFirstProductAdmin(user: SignedInUser, env: Record<string, string | undefined> = process.env): Promise<boolean> {
  const owner = ownerEmailFrom(env);
  if (owner === null || allowedEmailOf(user.email) !== owner) return false;
  return db().begin(async (tx) => {
    const [row] = await tx<{ claimed: boolean }[]>`select app.claim_first_product_admin(${user.id}, ${owner}) as claimed`;
    if (row?.claimed !== true) return false;
    await writeAudit(tx, { actorId: user.id, actorKind: "system", action: "product_admin.first_owner", target: `user:${user.id}`, after: { by: "owner_email" } });
    return true;
  });
}

/**
 * 検証の試しの人 inviter を管理者に立てる（1.1.0）。検証で inviter の形のときだけ DB の関数を呼ぶ。
 * DB の関数 app.claim_e2e_product_admin も、FORMA の印（app_metadata.forma_e2e。本人は書き換えられない）・メールの名前・メールが確かめ済み・メールのログインだけ、を確かめる
 */
export async function claimStagingInviterAdmin(user: SignedInUser, vercelEnv: string | undefined = process.env.VERCEL_ENV): Promise<boolean> {
  if (!isStagingInviter(user, vercelEnv, serverEnv().ALLOWED_EMAIL_DOMAIN)) return false;
  return db().begin(async (tx) => {
    const [row] = await tx<{ claimed: boolean }[]>`select app.claim_e2e_product_admin(${user.id}) as claimed`;
    if (row?.claimed !== true) return false;
    await writeAudit(tx, { actorId: user.id, actorKind: "system", action: "product_admin.e2e_inviter", target: `user:${user.id}`, after: { by: "forma_e2e" } });
    return true;
  });
}

/**
 * ログインした人がこのプロダクトの管理者か。まだ1人も立てていなければ、責任者のメールの人をここで最初の1人に立てる
 * （立てるのはこのプロダクトで1回だけ。管理者が0人に戻っても自動では立てない：マイグレーションの頭の注記）
 */
export async function productAdminOf(user: SignedInUser): Promise<boolean> {
  const check = () => db().begin((tx) => isProductAdmin(tx, user.id));
  if (await check()) return true;
  try {
    if (await claimFirstProductAdmin(user)) return true;
    // 検証の試しの人 inviter（検証でだけ。本番・手元では呼ばない）
    if (await claimStagingInviterAdmin(user)) return true;
  } catch (error) {
    // 中身は出さず、種類だけ残す
    console.error("product admin claim failed", error instanceof Error ? error.name : "unknown");
  }
  // 同じ人の別の画面が同時に立てて、こちらは順を待って負けたときも、管理者として通す（読み直す）
  return check();
}

/** 管理者だけの画面・窓口の入口。管理者でなければ「見つからない」にする（管理者だけの物があることも見せない） */
export async function requireProductAdmin(): Promise<SignedInUser> {
  const user = await requireUser();
  if (!(await productAdminOf(user))) notFound();
  return user;
}

export type AddProductAdminResult = "added" | "already" | "forbidden";

/** 今の管理者（actor。検証の試しの人を除く）が、ログインしたことのある人（userId）を管理者に足す。窓口の取引の中で呼ぶ */
export async function addProductAdmin(tx: Tx, actor: SignedInUser, userId: string): Promise<AddProductAdminResult> {
  // 検証の試しの人（e2e の行）は管理者を足せない（DB のトリガーも断る）。列 e2e は 0008 で足す（当たる前の DB でも読めるように行を JSON で見る）
  const [actorRow] = await tx<{ e2e: string | null }[]>`select to_jsonb(a) ->> 'e2e' as e2e from app.product_admins a where a.user_id = ${actor.id}`;
  if (!actorRow || actorRow.e2e === "true") return "forbidden";
  const rows = await tx`
    insert into app.product_admins (user_id, created_by) values (${userId}, ${actor.id})
    on conflict (user_id) do nothing
    returning user_id`;
  if (rows.length === 0) return "already";
  await writeAudit(tx, { actorId: actor.id, actorKind: "user", action: "product_admin.add", target: `user:${userId}` });
  return "added";
}
