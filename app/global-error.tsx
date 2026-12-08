"use client";

import "@/forma/design-system/fos/tokens/tokens.css";
import "./theme.css";
import "./globals.css";
import { ReportedErrorScreen } from "@/forma/modules/monitoring/error-screen";
import { fontFaceVariables } from "./fonts";

// 外枠（app/layout.tsx）そのもので起きたエラー。外枠の代わりに <html> から描く。英語の既定の画面の代わり（FOS の画面の型。上の帯にプロダクトの名前）。
// 受け止めた失敗は伏せてサーバーの記録に送り、画面のエラーの番号で引けるようにする（中身はモジュールの側。このファイルは書き換えない）
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="ja" className={fontFaceVariables}>
      <body>
        <ReportedErrorScreen error={error} reset={reset} boundary="global" product={{ name: "試しの回 2026-12-08", href: "/" }} />
      </body>
    </html>
  );
}
