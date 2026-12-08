import { NextResponse, type NextRequest } from "next/server";
import { supabaseForProxy } from "./supabase";

// 期限の近いセッションを更新する。ログインしていない人が画面を開いたらログインへ送る（認可は画面と窓口で毎回行う）
const PUBLIC_PATHS = ["/login", "/auth/"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = supabaseForProxy(request, () => {
    response = NextResponse.next({ request });
    return response;
  });
  const { data } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(p));
  if (!data.user && !isPublic && !path.startsWith("/api/")) {
    const redirect = NextResponse.redirect(new URL("/login", request.nextUrl.origin), 303);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
  return response;
}
