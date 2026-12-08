import { NextResponse, type NextRequest } from "next/server";
import { isLegalPath } from "@/forma/modules/legal";
import { proxy as loginProxy } from "@/forma/modules/login/proxy";

// 公開に要る書類（/legal/…）はログインしていない人も開ける。ほかはログインの部品に任せる
export async function proxy(request: NextRequest) {
  if (isLegalPath(request.nextUrl.pathname)) return NextResponse.next();
  return loginProxy(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
