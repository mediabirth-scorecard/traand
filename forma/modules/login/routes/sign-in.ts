import { NextResponse, type NextRequest } from "next/server";
import { serverEnv } from "@/lib/env";
import { FORMA_PROVIDER, loginProviderOf } from "../policy";
import { loadAllowedEmails } from "../session";
import { supabaseForRequest } from "../supabase";

// ログインの画面へ送る。守りは戻り先の判定（decideSignIn）。
// - custom:forma：FORMA が Google のログインの画面を出す（hd と prompt は FORMA が付ける）
// - google：hd は選びやすくするためだけ。FORMA の管理者が許したメール（個人の Gmail など）があるときは、そのアカウントも選べるよう hd を付けない
export async function GET(request: NextRequest) {
  const supabase = await supabaseForRequest();
  const provider = loginProviderOf(process.env.FORMA_LOGIN_PROVIDER);
  const redirectTo = new URL("/auth/callback", request.nextUrl.origin).toString();
  const { data, error } = await supabase.auth.signInWithOAuth(
    provider === FORMA_PROVIDER
      ? { provider: FORMA_PROVIDER, options: { redirectTo, skipBrowserRedirect: true } }
      : {
          provider: "google",
          options: {
            redirectTo,
            skipBrowserRedirect: true,
            queryParams: (await loadAllowedEmails()).length > 0 ? { prompt: "select_account" } : { hd: serverEnv().ALLOWED_EMAIL_DOMAIN, prompt: "select_account" },
          },
        },
  );
  if (error || !data.url) return NextResponse.redirect(new URL("/login?error=failed", request.nextUrl.origin), 303);
  return NextResponse.redirect(data.url, 303);
}
