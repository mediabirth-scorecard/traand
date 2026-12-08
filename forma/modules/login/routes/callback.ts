import { NextResponse, type NextRequest } from "next/server";
import { writeAudit } from "@/forma/modules/audit-log";
import { db } from "@/lib/db";
import { decideSignInNow } from "../session";
import { supabaseWithBufferedCookies } from "../supabase";

const toLogin = (origin: string, error: "failed" | "not_allowed") => NextResponse.redirect(new URL(`/login?error=${error}`, origin), 303);

// Google から戻ったところ。許すドメインか、FORMA の管理者が許したメールの、確かめ済みのメールのときだけ、セッションの Cookie を渡す
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  try {
    const code = request.nextUrl.searchParams.get("code");
    if (!code) return toLogin(origin, "failed");
    const { supabase, applyTo } = await supabaseWithBufferedCookies();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) return toLogin(origin, "failed");
    const decision = await decideSignInNow(data.user);
    await db().begin((tx) =>
      writeAudit(tx, {
        actorId: data.user.id,
        actorKind: "user",
        action: decision.allowed ? "sign_in" : "sign_in_rejected",
        target: "session",
        after: decision.allowed ? null : { reason: decision.reason },
      }),
    );
    if (!decision.allowed) {
      await supabase.auth.signOut({ scope: "global" });
      return toLogin(origin, "not_allowed");
    }
    return applyTo(NextResponse.redirect(new URL("/", origin), 303));
  } catch (error) {
    // 中身は出さず、種類だけ残す
    console.error("auth callback failed", error instanceof Error ? error.name : "unknown");
    return toLogin(origin, "failed");
  }
}
