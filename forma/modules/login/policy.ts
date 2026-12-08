// ログインできる人の判定（純粋な関数）。Google（FORMA を発行元にする custom:forma か、前の形の google）で、確かめ済みの、許すドメインのメールか、
// FORMA の管理者が1件ずつ許したメールだけ（と、検証だけの試しの人）

// FORMA を発行元にする Supabase の provider の名前（FORMA の自動準備が Supabase に作る。FORMA の docs/adr/0023 の 3-7・3-8）
export const FORMA_PROVIDER = "custom:forma";
// 移る間は、前の形（Google の provider）の身元も受ける（FORMA の docs/adr/0023 の 3-8・3-9）
export const SIGN_IN_PROVIDERS: readonly string[] = [FORMA_PROVIDER, "google"];

// ログインに使う provider。FORMA の自動準備が、FORMA を発行元にする形で作ったプロダクトだけ、環境変数 FORMA_LOGIN_PROVIDER に custom:forma を置く。
// 無い・ほかの値なら前の形（google）。FORMA が Supabase に入れた方と同じ物を使う（違うとログインできない）
export function loginProviderOf(value: string | undefined): "custom:forma" | "google" {
  return value === FORMA_PROVIDER ? FORMA_PROVIDER : "google";
}
export type AuthUserLike = {
  email?: string | null;
  email_confirmed_at?: string | null;
  identities?: { provider: string; identity_data?: Record<string, unknown> | null }[] | null;
  // FORMA がサーバーから付ける印（本人は書き換えられない）。検証の試しの人は forma_e2e: true
  app_metadata?: Record<string, unknown> | null;
};

export function emailDomainOf(email: string | null | undefined): string | null {
  if (!email) return null;
  const at = email.lastIndexOf("@");
  if (at <= 0 || at !== email.indexOf("@")) return null;
  return email.slice(at + 1).toLowerCase();
}

// 許したメールと比べるときの形：前後の空白を落とし、ASCII の見える文字だけのときだけ小文字にする（ほかは null）。
// ASCII でない文字は lower で ASCII の文字に落ちる物がある（İ → i、K（ケルビン）→ k）ので、小文字にする前に断る。
// Gmail の点や + の後ろを読み替えない（ちょうど同じメールだけ）。DB の Hook（supabase/migrations の forma_auth）と同じ見方
export function allowedEmailOf(email: string | null | undefined): string | null {
  if (typeof email !== "string") return null;
  const trimmed = email.trim();
  if (!/^[!-~]+$/.test(trimmed)) return null;
  const lower = trimmed.toLowerCase();
  const at = lower.indexOf("@");
  if (at <= 0 || at !== lower.lastIndexOf("@") || at === lower.length - 1) return null;
  return lower;
}

// 検証の試しの人（FORMA の画面の通しテスト e2e-staging だけが使う。FORMA が検証の Supabase にだけサーバーから作り、パスワードは GitHub の Environment の秘密にだけ置く）。
// 通すのは、Vercel の検証（VERCEL_ENV が preview）で、メールの名前が forma-e2e-inviter-<記号>・forma-e2e-invitee-<記号>、許すドメイン、
// FORMA の印（app_metadata.forma_e2e）があり、メールのログインの1つだけを持ち、メールが確かめ済みの人だけ。本番（production）・手元では誰も通さない
export const STAGING_TESTER_NAME = /^forma-e2e-(inviter|invitee)-[a-z]{2,6}$/;

export function isStagingTester(user: AuthUserLike, allowedDomain: string, vercelEnv: string | undefined): boolean {
  if (vercelEnv !== "preview") return false;
  if (user.app_metadata?.forma_e2e !== true) return false;
  const email = typeof user.email === "string" ? user.email : "";
  if (email !== email.toLowerCase() || emailDomainOf(email) !== allowedDomain.toLowerCase()) return false;
  if (!STAGING_TESTER_NAME.test(email.slice(0, email.indexOf("@")))) return false;
  const ids = user.identities ?? [];
  return ids.length === 1 && ids[0].provider === "email" && Boolean(user.email_confirmed_at);
}

export type SignInDecision = { allowed: true } | { allowed: false; reason: "wrong_provider" | "not_allowed_domain" | "email_not_verified" };

// allowedEmails：FORMA の管理者が許したメールの一覧（DB の forma_auth.allowed_emails()。session.ts の loadAllowedEmails が読む）。
// 渡さなければ、許すドメインだけ
// options.vercelEnv：Vercel の VERCEL_ENV（検証の試しの人を通すかを決める。渡さなければ通さない）
export function decideSignIn(user: AuthUserLike, allowedDomain: string, allowedEmails: readonly string[] = [], options: { vercelEnv?: string } = {}): SignInDecision {
  const email = user.email?.toLowerCase() ?? null;
  const signedIn = user.identities?.some(
    (i) => SIGN_IN_PROVIDERS.includes(i.provider) && typeof i.identity_data?.email === "string" && i.identity_data.email.toLowerCase() === email,
  );
  if (!signedIn) return isStagingTester(user, allowedDomain, options.vercelEnv) ? { allowed: true } : { allowed: false, reason: "wrong_provider" };
  if (emailDomainOf(email) !== allowedDomain.toLowerCase()) {
    const listed = allowedEmailOf(user.email);
    if (listed === null || !allowedEmails.includes(listed)) return { allowed: false, reason: "not_allowed_domain" };
  }
  if (!user.email_confirmed_at) return { allowed: false, reason: "email_not_verified" };
  return { allowed: true };
}
