import localFont from "next/font/local";

// FOS デザインシステム第18版の書体（app/fonts/ の woff2。FORMA が届ける。許諾は app/fonts/NOTICE.txt と OFL-*.txt）。
// トークン（forma/design-system/fos/tokens/tokens.css）の書体の並びの先頭 var(--font-face-*) に入る。
// 外枠（app/layout.tsx）とエラーの画面（app/global-error.tsx）の <html> に fontFaceVariables を付ける。
// 書体を差しかえるときは、このファイルではなく app/theme.css の --font-sans・--font-display・--font-mono を書く
// display: "optional"：最初の描画までに間に合わなければ、その画面の間は代わりの書体のまま入れ替えない（ずれゼロ、CLS 0）。
// "swap" だと書体の入れ替えで画面がずれ、ひな形の「世界基準の関所」（CLS 0）に落ちる（KASHI の /login で CLS 0.0003。FORMA 本体の app/fonts.ts と同じにした）

// 見出しの欧文（Archivo。太さ 700〜800 の可変）
const display = localFont({
  src: "./fonts/archivo-700-800.woff2",
  weight: "700 800",
  style: "normal",
  display: "optional",
  variable: "--font-face-display",
});

// 本文（IBM Plex Sans JP のサブセット。名前は FOS Sans JP）。大きいので先読みしない
const sans = localFont({
  src: [
    { path: "./fonts/fos-sans-jp-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/fos-sans-jp-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/fos-sans-jp-700.woff2", weight: "700", style: "normal" },
  ],
  display: "optional",
  preload: false,
  variable: "--font-face-sans",
});

// 数字と番号（Martian Mono。太さ 400〜600 の可変）
const mono = localFont({
  src: "./fonts/martian-mono-400-600.woff2",
  weight: "400 600",
  style: "normal",
  display: "optional",
  variable: "--font-face-mono",
});

export const fontFaceVariables = `${display.variable} ${sans.variable} ${mono.variable}`;
