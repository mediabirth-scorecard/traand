import type { Metadata } from "next";
import "@/forma/design-system/fos/tokens/tokens.css";
// FORMA 4.0 の部品（forma/design-system の直下）と型のための互換の別名（FOS のトークンの後に読む。FORMA の PR-16）
import "@/forma/design-system/tokens/fos-aliases.css";
import { LegalFooter } from "@/forma/modules/legal/footer";
import { fontFaceVariables } from "./fonts";
import "./theme.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "試しの回 2026-12-08",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" className={fontFaceVariables}>
      <body>
        {children}
        <LegalFooter />
      </body>
    </html>
  );
}
