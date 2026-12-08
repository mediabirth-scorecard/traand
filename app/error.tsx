"use client";

import { ReportedErrorScreen } from "@/forma/modules/monitoring/error-screen";

// 画面の中で起きたエラー（外枠より内側）。英語の既定の画面の代わりに、FORMA の見張りのエラーの画面（FOS の画面の型）を出す。上の帯にプロダクトの名前。
// 受け止めた失敗は伏せてサーバーの記録に送り、画面のエラーの番号で引けるようにする（中身はモジュールの側。このファイルは書き換えない）
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ReportedErrorScreen error={error} reset={reset} boundary="app" product={{ name: "試しの回 2026-12-08", href: "/" }} />;
}
