import { NextResponse, type NextRequest } from "next/server";
import { supabaseForRequest } from "../supabase";

// ログアウト。別のサイトから送らせないように、送り元が同じサイトのときだけ受ける
export async function POST(request: NextRequest) {
  const origin = request.nextUrl.origin;
  if (request.headers.get("origin") !== origin) {
    return Response.json({ error: { code: "FORBIDDEN", message: "この操作はできません。画面を読み直してください。" } }, { status: 403 });
  }
  const supabase = await supabaseForRequest();
  await supabase.auth.signOut({ scope: "local" });
  return NextResponse.redirect(new URL("/login", origin), 303);
}
