import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// 公開に要る書類（FORMA の T40）。中身は FORMA で確かめ役が確定した版で、FORMA が content/legal/<種類>.md に書き出す。
// ここでは書き換えない（直すときは FORMA で直し、確定し直す）
// 1.1.0：画面の下のリンク（footer.tsx）を FOS デザインシステム第18版のトークンの文字の段にし、押せる高さ 44px と、
//        狭い画面の画面の型（AppShell）の下の行き先の分の空きを取った（FORMA の計画 PR-4）。前の版のトークンだけのプロダクトでは、空きの値が無いので今までの形で出る
export const LEGAL_MODULE_VERSION = "1.1.0";

// 公開の画面に出す書類（ストアの申告はストアに出すので、画面には出さない）
export const LEGAL_PAGES = [
  { kind: "terms", label: "利用規約" },
  { kind: "privacy", label: "プライバシーポリシー" },
  { kind: "commerce", label: "特定商取引法に基づく表記" },
] as const;
export type LegalKind = (typeof LEGAL_PAGES)[number]["kind"];

export const LEGAL_PATH_PREFIX = "/legal/";

// ログインしていない人も開ける住所（proxy でログインへ送らない）。書類の3ページの住所に完全に一致するものだけ
// （/legal/ の下にあとで別の画面を作っても、ログインなしでは開けない。末尾の / や続きのある住所も通さない）
export function isLegalPath(path: string): boolean {
  return LEGAL_PAGES.some((p) => path === `${LEGAL_PATH_PREFIX}${p.kind}`);
}

export function isLegalKind(value: string): value is LegalKind {
  return LEGAL_PAGES.some((p) => p.kind === value);
}

const fileOf = (kind: LegalKind) => join(process.cwd(), "content", "legal", `${kind}.md`);

// 確定した版の中身（まだ書き出されていなければ null）
export function readLegalDocument(kind: LegalKind): string | null {
  const file = fileOf(kind);
  return existsSync(file) ? readFileSync(file, "utf8") : null;
}

// 書き出された書類だけ（画面の下のリンク）
export function availableLegalPages(): { kind: LegalKind; label: string; href: string }[] {
  return LEGAL_PAGES.filter((p) => existsSync(fileOf(p.kind))).map((p) => ({ kind: p.kind, label: p.label, href: `${LEGAL_PATH_PREFIX}${p.kind}` }));
}

export type LegalBlock = { type: "h1" | "h2" | "p" | "li" | "table"; text: string };

// 書類の Markdown を、見出し・段落・箇条書き・表（そのまま）に分ける（HTML として読まない。中身は文字として出す）
export function legalBlocks(markdown: string): LegalBlock[] {
  const blocks: LegalBlock[] = [];
  let paragraph: string[] = [];
  let table: string[] = [];
  const flush = () => {
    if (paragraph.length > 0) blocks.push({ type: "p", text: paragraph.join("\n") });
    if (table.length > 0) blocks.push({ type: "table", text: table.join("\n") });
    paragraph = [];
    table = [];
  };
  for (const line of markdown.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.startsWith("|")) {
      if (paragraph.length > 0) flush();
      table.push(trimmed);
      continue;
    }
    if (trimmed === "" || table.length > 0) flush();
    if (trimmed === "") continue;
    if (trimmed.startsWith("## ")) {
      flush();
      blocks.push({ type: "h2", text: trimmed.slice(3) });
    } else if (trimmed.startsWith("# ")) {
      flush();
      blocks.push({ type: "h1", text: trimmed.slice(2) });
    } else if (/^(- |\d+\. )/.test(trimmed)) {
      flush();
      blocks.push({ type: "li", text: trimmed.replace(/^(- |\d+\. )/, "") });
    } else {
      paragraph.push(trimmed);
    }
  }
  flush();
  return blocks;
}
