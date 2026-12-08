import { connection } from "next/server";

// 稼働の確かめ（FORMA の公開した後の見張りが、本番のこの住所を定期的に読む）。中身は返さない
// 毎回その時に答える（組み立てたときの答えを置いておかない）。cacheComponents では、何も読まない GET の窓口は組み立てのときに
// 先に作って置かれうるので、connection() でリクエストが来てから答えると決める（route segment config の dynamic は cacheComponents と合わない。#1062）
export async function GET(): Promise<Response> {
  await connection();
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
