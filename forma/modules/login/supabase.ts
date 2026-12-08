import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";

// セッションはブラウザのスクリプトから読めない Cookie に置く。ログインの処理は全てサーバーで行う
export const SESSION_COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};

const hardened = (options: CookieOptions | undefined): CookieOptions => ({ ...options, ...SESSION_COOKIE_OPTIONS });
const AUTH = { flowType: "pkce" as const, autoRefreshToken: false, detectSessionInUrl: false };

export async function supabaseForRequest() {
  const store = await cookies();
  const env = serverEnv();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: SESSION_COOKIE_OPTIONS,
    cookies: {
      getAll: () => store.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) store.set(name, value, hardened(options));
        } catch {
          // 画面の描画中は Cookie を書けない。更新は proxy が行う
        }
      },
    },
    auth: AUTH,
  });
}

// ログインの戻り先：判定で通したときだけ Cookie を返事に載せる
export async function supabaseWithBufferedCookies() {
  const store = await cookies();
  const env = serverEnv();
  const pending: { name: string; value: string; options: CookieOptions }[] = [];
  const supabase = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: SESSION_COOKIE_OPTIONS,
    cookies: {
      getAll: () => store.getAll(),
      setAll: (toSet) => {
        for (const { name, value, options } of toSet) pending.push({ name, value, options: hardened(options) });
      },
    },
    auth: AUTH,
  });
  return {
    supabase,
    applyTo(response: NextResponse) {
      for (const { name, value, options } of pending) response.cookies.set(name, value, options);
      return response;
    },
  };
}

export function supabaseForProxy(request: NextRequest, getResponse: () => NextResponse) {
  const env = serverEnv();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: SESSION_COOKIE_OPTIONS,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        for (const { name, value } of toSet) request.cookies.set(name, value);
        const response = getResponse();
        for (const { name, value, options } of toSet) response.cookies.set(name, value, hardened(options));
      },
    },
    auth: AUTH,
  });
}
