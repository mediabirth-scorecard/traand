import { availableLegalPages } from "./index";

// 画面の下の書類のリンク（書き出された書類だけ）。ログインしていない人も開ける。
// 値は FOS デザインシステム第18版のトークンだけ。リンクは押せる高さ 44px（layout-hit）。
// 狭い画面では画面の型（AppShell）の下の行き先（layout-tabbar）と、その上の主の操作の帯（押せる高さ＋上下の余白）が下に重なるので、
// その分を下に空ける（広い画面では下の余白が広くなるだけ）。
// FOS に無い前のトークン（FORMA 4.0）のプロダクトに書き出しで入っても崩れないよう、FOS だけの値には前の名前を代わりに書く
export function LegalFooter() {
  const pages = availableLegalPages();
  if (pages.length === 0) return null;
  return (
    <footer
      style={{
        display: "flex",
        flexWrap: "wrap",
        columnGap: "var(--space-4)",
        padding: "var(--space-4) var(--space-4) calc(var(--space-6) * 2 + var(--layout-tabbar, 0px) + var(--layout-hit, 0px) + env(safe-area-inset-bottom, 0px))",
        borderTop: "1px solid var(--line)",
        background: "var(--ground)",
        fontSize: "var(--type-body-sm-font-size, var(--type-small-font-size))",
        lineHeight: "var(--type-body-sm-line-height, var(--type-small-line-height))",
      }}
    >
      {pages.map((p) => (
        <a key={p.kind} href={p.href} style={{ display: "inline-flex", alignItems: "center", minHeight: "var(--layout-hit, var(--control-height))", color: "var(--ink-muted)" }}>
          {p.label}
        </a>
      ))}
    </footer>
  );
}
