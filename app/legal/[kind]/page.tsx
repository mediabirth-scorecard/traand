import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isLegalKind, LEGAL_PAGES, legalBlocks, readLegalDocument } from "@/forma/modules/legal";

// 公開に要る書類のページ（FORMA の T40）。ログインしていない人も開ける（proxy.ts）。中身は FORMA で確定した版。
// 住所の値（params）を読む所は <Suspense> の中に置く（cacheComponents では、外に置くと組み立て（next build）が止まる。#1062）
export default function LegalPage({ params }: { params: Promise<{ kind: string }> }) {
  return (
    <Suspense fallback={null}>
      <LegalContent params={params} />
    </Suspense>
  );
}

async function LegalContent({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!isLegalKind(kind)) notFound();
  const markdown = readLegalDocument(kind);
  if (!markdown) notFound();
  const label = LEGAL_PAGES.find((p) => p.kind === kind)?.label ?? "";
  return (
    <main style={{ maxWidth: 800, margin: "0 auto", padding: "var(--space-8)", lineHeight: 1.8 }} aria-label={label}>
      {legalBlocks(markdown).map((b, i) => {
        if (b.type === "h1") return <h1 key={i}>{b.text}</h1>;
        if (b.type === "h2") return <h2 key={i}>{b.text}</h2>;
        if (b.type === "li") return <p key={i}>・{b.text}</p>;
        if (b.type === "table") return <pre key={i} style={{ whiteSpace: "pre-wrap", fontFamily: "inherit" }}>{b.text}</pre>;
        return <p key={i} style={{ whiteSpace: "pre-wrap" }}>{b.text}</p>;
      })}
    </main>
  );
}
