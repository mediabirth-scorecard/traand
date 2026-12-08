import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { serverEnv } from "@/lib/env";
import { decideSignIn, type AuthUserLike, type SignInDecision } from "./policy";
import { supabaseForRequest } from "./supabase";

export type SignedInUser = { id: string; email: string };

// FORMA の管理者が許したメールの一覧（DB の関数 forma_auth.allowed_emails()。FORMA が書き換える。supabase/migrations の forma_auth）。
// 読めない（関数がまだ無い・DB に届かない）ときは空の一覧（許したメールの人は入れない。許すドメインの人には関係ない）
export async function loadAllowedEmails(): Promise<string[]> {
  try {
    const rows = await db()<{ emails: unknown }[]>`select forma_auth.allowed_emails() as emails`;
    const emails = rows[0]?.emails;
    return Array.isArray(emails) ? emails.filter((e): e is string => typeof e === "string") : [];
  } catch {
    return [];
  }
}

// ログインできるか。許すドメインの人は DB を読まずに決め、ドメインが違うときだけ許したメールの一覧を読む
export async function decideSignInNow(user: AuthUserLike): Promise<SignInDecision> {
  const domain = serverEnv().ALLOWED_EMAIL_DOMAIN;
  // 検証の試しの人は Vercel の検証（preview）でだけ通す（policy.ts の isStagingTester）
  const options = { vercelEnv: process.env.VERCEL_ENV };
  const first = decideSignIn(user, domain, [], options);
  if (first.allowed || first.reason !== "not_allowed_domain") return first;
  return decideSignIn(user, domain, await loadAllowedEmails(), options);
}

// 今のリクエストのログインした人。毎回 Supabase Auth のサーバーで確かめ、ログインのときと同じ判定をかける
// （許したメールの人は、一覧から外された次のリクエストから入れない）
export async function currentUser(): Promise<SignedInUser | null> {
  const supabase = await supabaseForRequest();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.email) return null;
  if (!(await decideSignInNow(data.user)).allowed) return null;
  return { id: data.user.id, email: data.user.email };
}

export async function requireUser(): Promise<SignedInUser> {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}
