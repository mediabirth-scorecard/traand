// FOS デザインシステム 第19版のトークン。FORMA 本体の画面とプロダクトのひな形が読む。
// 第18版の正本は Artifact https://claude.ai/artifact/RpgRK6ZgvPv6AxMnv8HN2b の project/tokens.json（version 1。読んだ版 1792541988-b715）。
// 第19版（tokens.json version 2）は FINIS 2026-10-27「FOS デザインシステムの直し」を受けてこのリポジトリで作った（docs/decisions.md「FOS 第19版」）。
// 第19版の tokens.json の原文が tests/components/fixtures/fos-tokens.json で、名前・値・順番が食い違えば
// tests/components/fos-tokens.test.ts が止める。ここで値を作らない（写しは承認役が [要承認] の PR で直す）。
// FOS の名前だけを置く。FORMA 4.0 の部品のための別名は FORMA 4.0 の側（components/tokens/fos-aliases.ts・fos-aliases.css）にある。
// tokens.css はこのファイルから作る（npm run tokens:css）。手で書き換えない。
//
// このファイルは他のファイルを読み込まない（node の型の取り除きだけで tokens.css を作れるようにするため）。

/** 部品「fos-tokens」の版。トークンの名前・値を変えたら上げる（docs/design-system.md）。2.0.0（PR-16）：互換の別名を外した。3.0.0（第19版）：文字の段を8つの大きさに・線を濃く・ランプの色 */
export const FOS_TOKENS_VERSION = "3.0.0";

/** 正本。tokens.json の name と version、DS の版（第19版）、第18版を読んだ Artifact の版（第19版はこのリポジトリが正本）。 */
export const FOS_SOURCE = {
  name: "FOS デザインシステム",
  tokensVersion: 2,
  edition: 19,
  artifactVersion: "1792541988-b715",
  /** layoutTokens の出どころ（正本の tokens.json に無い。第19版に足す案） */
  layout: "画面の型の設計 1.3（第19版の案、決め D1 2026-10-22）",
} as const;

/** テーマ。light が既定、dark は利用者の機械の設定（prefers-color-scheme: dark）か、<html data-theme="dark"> で切り替わる。 */
export const FOS_THEMES = ["light", "dark"] as const;
export type FosTheme = (typeof FOS_THEMES)[number];

/**
 * テーマの段（tokens.css と、プロダクトの app/theme.css が書いてよい段。scripts/check-parts.mjs も同じ文字で確かめる）。
 * - light：:root（既定）
 * - darkMedia：機械の設定が dark のとき。<html data-theme="light"> で light に固定した画面は外す
 * - darkAttr：<html data-theme="dark"> で dark に固定した画面
 * dark の2つの段は :root より強い（:not([…]) と [data-theme] の分）。theme.css が :root に light の値だけを書いても、dark の値は消えない
 */
export const FOS_THEME_SELECTORS = {
  light: ":root",
  darkMedia: { media: "(prefers-color-scheme: dark)", selector: ':root:not([data-theme="light"])' },
  darkAttr: ':root[data-theme="dark"]',
  lightAttr: ':root[data-theme="light"]',
} as const;

type Themed = { light: string; dark: string };

/**
 * 色（55）。地・墨・状態4つ（stop・caution・done・ai）・ランプ・顔の面・OS の色・土の地・差し色。正本の順番のまま。
 * どの組み合わせも正本が light・dark で 4.5:1（線と焦点の輪は 3:1）を確かめてある。
 */
export const colorTokens = {
  "ground": { light: "#e7e7e3", dark: "#121211" },
  "surface": { light: "#ffffff", dark: "#1c1c1a" },
  "surface-sunk": { light: "#d9d9d3", dark: "#272724" },
  "grid": { light: "#dcdcd7", dark: "#22221f" },
  "line": { light: "#b0b0a8", dark: "#45453f" },
  "line-strong": { light: "#83837b", dark: "#6f6f68" },
  "ink": { light: "#161614", dark: "#ecebe6" },
  "ink-muted": { light: "#585852", dark: "#a4a49c" },
  "on-ink": { light: "#ffffff", dark: "#161614" },
  "stop": { light: "#e8562c", dark: "#ee6a40" },
  "on-stop": { light: "#161614", dark: "#161614" },
  "stop-ink": { light: "#b03a16", dark: "#f28a63" },
  "caution": { light: "#f5bd72", dark: "#f5bd72" },
  "on-caution": { light: "#161614", dark: "#161614" },
  "caution-ink": { light: "#87500a", dark: "#f5bd72" },
  "done": { light: "#46667f", dark: "#8fa8be" },
  "on-done": { light: "#ffffff", dark: "#161614" },
  "done-ink": { light: "#46667f", dark: "#9db3c7" },
  "ai": { light: "#dcaa2a", dark: "#e2b43c" },
  "on-ai": { light: "#161614", dark: "#161614" },
  "ai-ink": { light: "#6a5300", dark: "#e2b43c" },
  "lamp-well": { light: "#161614", dark: "#000000" },
  "lamp-off": { light: "#2f2f2c", dark: "#1f1f1d" },
  "lamp-stop": { light: "#d8461c", dark: "#d8461c" },
  "lamp-ai": { light: "#f8e850", dark: "#f8e850" },
  "lamp-idle": { light: "#8a8a83", dark: "#8a8a83" },
  "lamp-done": { light: "#94b4dc", dark: "#94b4dc" },
  "on-well": { light: "#ecebe6", dark: "#ecebe6" },
  "face-olive": { light: "#6f7563", dark: "#6f7563" },
  "face-sage": { light: "#b6b9a8", dark: "#b6b9a8" },
  "face-mist": { light: "#a3b1ae", dark: "#a3b1ae" },
  "face-apricot": { light: "#fdbe6a", dark: "#fdbe6a" },
  "face-pink": { light: "#f2a8d8", dark: "#f2a8d8" },
  "face-brick": { light: "#9b5148", dark: "#9b5148" },
  "on-face": { light: "#161614", dark: "#161614" },
  "on-face-deep": { light: "#ffffff", dark: "#ffffff" },
  "os-forma": { light: "#646b52", dark: "#a7af90" },
  "os-fons": { light: "#8f5f85", dark: "#d4a6c8" },
  "os-fof": { light: "#4f7470", dark: "#9cb8b3" },
  "os-fama": { light: "#9d6278", dark: "#f4bcd4" },
  "earth-sand": { light: "#dcd8c6", dark: "#2f2d26" },
  "earth-khaki": { light: "#c6c0a4", dark: "#403d33" },
  "earth-sage": { light: "#a9b29b", dark: "#3a4133" },
  "earth-olive": { light: "#5f6a4c", dark: "#3f4834" },
  "earth-clay": { light: "#7a5f4e", dark: "#46392f" },
  "on-earth": { light: "#161614", dark: "#ecebe6" },
  "on-earth-muted": { light: "#3f3d33", dark: "#bdbaab" },
  "on-earth-deep": { light: "#ffffff", dark: "#ecebe6" },
  "on-earth-deep-muted": { light: "#cfc9b0", dark: "#bdbaab" },
  "signal-yellow": { light: "#e8c63a", dark: "#e8c63a" },
  "signal-orange": { light: "#ee9443", dark: "#ee9443" },
  "signal-green": { light: "#5f9a62", dark: "#5f9a62" },
  "signal-oxblood": { light: "#962d26", dark: "#962d26" },
  "on-signal": { light: "#161614", dark: "#161614" },
  "on-signal-deep": { light: "#ffffff", dark: "#ffffff" },
} as const satisfies Record<string, Themed>;

export type FosColorName = keyof typeof colorTokens;

/**
 * 書体の並び。先頭は next/font が先に読み込んだ書体の変数（--font-face-*。書体を同梱する PR で layout が置く）。
 * 変数が無いときは正本の並びのまま（機械に入っている書体か、その代わり）。
 */
export const fontFamilies = {
  display: 'var(--font-face-display, Archivo), var(--font-face-sans, "IBM Plex Sans JP"), "Helvetica Neue", Arial, sans-serif',
  sans: 'var(--font-face-sans, "IBM Plex Sans JP"), "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", Meiryo, "Noto Sans JP", sans-serif',
  mono: 'var(--font-face-mono, "Martian Mono"), ui-monospace, Menlo, monospace',
} as const;

export type FosFontFamilyName = keyof typeof fontFamilies;

type TypeStyle = {
  name: string;
  family?: FosFontFamilyName;
  fontSize: string;
  lineHeight: number | string;
  fontWeight: number;
  letterSpacing?: string;
};
type TypeGroup = { name: string; family: FosFontFamilyName; styles: readonly TypeStyle[] };

/**
 * 文字の段（4グループ17段：Display・Text・Numerals・Hero）。段の書体は、段に family があればそれ、無ければグループの family。
 * 第19版：名前は17のまま（画面とひな形が読む名前を変えない）、大きさは8つ（120・64・32・24・18・15・14・12）にまとめた。
 * 日本語の見出しは Plex Sans JP の太字（title・heading・hero-head）。Archivo（display・hero-head-en）は英字のロゴ・英語の見出しだけ
 * （書体の並びの2番目に Plex Sans JP を置いたので、日本語が混ざっても Plex で出る）。Martian Mono は 32px 以上の数字（num-lg 以上）だけ。
 * 表の数字・日時・記号（num-sm）と帯・タブの数字（num-md）は Plex Sans JP に font-variant-numeric: tabular-nums を付けて使う。
 * 12px（label・display-sm・index-label）は表の見出しなど読まなくて済む物だけ。読む物は14px以上。
 * 行間は正本のまま（倍率の数か px）。
 */
export const typeGroups = [
  {
    name: "Display",
    family: "display",
    styles: [
      { name: "display-xl", fontSize: "64px", lineHeight: 0.96, fontWeight: 800, letterSpacing: "-0.035em" },
      { name: "display-lg", fontSize: "32px", lineHeight: 1.05, fontWeight: 800, letterSpacing: "-0.02em" },
      { name: "display-sm", fontSize: "12px", lineHeight: "16px", fontWeight: 700, letterSpacing: "0.06em" },
    ],
  },
  {
    name: "Text",
    family: "sans",
    styles: [
      { name: "title", fontSize: "24px", lineHeight: "34px", fontWeight: 700 },
      { name: "heading", fontSize: "18px", lineHeight: "28px", fontWeight: 700 },
      { name: "body", fontSize: "15px", lineHeight: "26px", fontWeight: 400 },
      { name: "body-sm", fontSize: "14px", lineHeight: "24px", fontWeight: 400 },
      { name: "label", fontSize: "12px", lineHeight: "16px", fontWeight: 500, letterSpacing: "0.04em" },
    ],
  },
  {
    name: "Numerals",
    family: "mono",
    styles: [
      { name: "num-giant", fontSize: "120px", lineHeight: 0.86, fontWeight: 600, letterSpacing: "-0.06em" },
      { name: "num-xl", fontSize: "64px", lineHeight: 0.9, fontWeight: 600, letterSpacing: "-0.05em" },
      { name: "num-lg", fontSize: "32px", lineHeight: 1, fontWeight: 500, letterSpacing: "-0.03em" },
      { name: "num-md", family: "sans", fontSize: "18px", lineHeight: "24px", fontWeight: 500 },
      { name: "num-sm", family: "sans", fontSize: "14px", lineHeight: "24px", fontWeight: 400 },
    ],
  },
  {
    name: "Hero",
    family: "sans",
    styles: [
      { name: "hero-head", fontSize: "32px", lineHeight: "44px", fontWeight: 700 },
      { name: "hero-head-en", family: "display", fontSize: "32px", lineHeight: 1, fontWeight: 800, letterSpacing: "-0.03em" },
      { name: "num-hero", family: "mono", fontSize: "120px", lineHeight: 0.86, fontWeight: 600, letterSpacing: "-0.06em" },
      { name: "index-label", family: "sans", fontSize: "12px", lineHeight: "16px", fontWeight: 400, letterSpacing: "0.02em" },
    ],
  },
] as const satisfies readonly TypeGroup[];

export type FosTypeStyleName = (typeof typeGroups)[number]["styles"][number]["name"];

/** 余白（4〜64px の8段）。 */
export const spacingTokens = {
  "space-1": "4px",
  "space-2": "8px",
  "space-3": "12px",
  "space-4": "16px",
  "space-6": "24px",
  "space-8": "32px",
  "space-12": "48px",
  "space-16": "64px",
} as const;

/** 角は3つだけ。 */
export const radiusTokens = {
  "radius-sm": "4px",
  "radius-lg": "28px",
  "radius-full": "9999px",
} as const;

/** 影は使わないのが既定。焦点の輪と、浮かぶ物だけの shadow-float。テーマで値が変わる。 */
export const shadowTokens = {
  "focus-ring": { light: "0 0 0 2px #e7e7e3, 0 0 0 4px #161614", dark: "0 0 0 2px #121211, 0 0 0 4px #ecebe6" },
  "shadow-float": { light: "0 8px 24px -8px #16161433", dark: "0 8px 24px -8px #000000cc" },
} as const satisfies Record<string, Themed>;

/** 動きの長さ（17）。 */
export const durationTokens = {
  "dur-respond": "100ms",
  "dur-fast": "120ms",
  "dur-move": "150ms",
  "dur-base": "240ms",
  "delay-indicator": "300ms",
  "dur-mark": "900ms",
  "dur-matrix": "1400ms",
  "dur-breathe": "2400ms",
  "stagger-col": "48ms",
  "stagger-digit": "40ms",
  "stagger-cell": "20ms",
  "stagger-word": "90ms",
  "dur-press": "80ms",
  "dur-settle": "220ms",
  "dur-stack": "260ms",
  "dur-fan": "360ms",
  "stagger-card": "28ms",
} as const;

/** 動きの緩急（5）。ばねは弾まない。 */
export const easingTokens = {
  "ease-instrument": "cubic-bezier(0.2, 0, 0, 1)",
  "ease-step": "steps(1, end)",
  "ease-breathe": "cubic-bezier(0.45, 0, 0.55, 1)",
  "ease-settle": "cubic-bezier(0.16, 1, 0.3, 1)",
  "ease-spring": "linear(0 0%, 0.051 4%, 0.163 8%, 0.294 12%, 0.422 16%, 0.537 20%, 0.657 25%, 0.751 30%, 0.834 36%, 0.905 44%, 0.955 54%, 0.982 66%, 0.994 80%, 1 100%)",
} as const;

/**
 * 配置（layout、11）。DS v18 に配置の値が無いので、画面の型の設計（第19版に足す節の案 1.3、決め D1「案のとおり」2026-10-22）で足した家族。
 * 値は全て 8 の倍数（layout-hit の 44 は押す所の最小で、DS の Button の高さと同じ）。プロダクトは差しかえられない。
 * 使うのは画面の型（components/fos/layout）。layout-break はメディアクエリに var() を書けないので、型の CSS は 1024px と書き、試験で食い違いを止める。
 * 正本の tokens.json に第19版で入ったら、写しの試験（tests/components/fos-tokens.test.ts）へ移す。
 */
export const layoutTokens = {
  "layout-break": "1024px",
  "layout-nav": "240px",
  "layout-content": "1120px",
  "layout-main": "736px",
  "layout-side": "360px",
  "layout-panel": "400px",
  "layout-form": "640px",
  "layout-read": "720px",
  "layout-topbar": "56px",
  "layout-tabbar": "64px",
  "layout-hit": "44px",
} as const;

export type FosTypeProp = "font-family" | "font-size" | "line-height" | "font-weight" | "letter-spacing";

/** 文字の段 1つ分の CSS 変数名。例：typeVar("body-sm", "font-size") → "--type-body-sm-font-size" */
export function typeVar(style: string, prop: FosTypeProp): string {
  return `--type-${style}-${prop}`;
}

function typeProps(style: TypeStyle, groupFamily: FosFontFamilyName): Array<[FosTypeProp, string]> {
  const out: Array<[FosTypeProp, string]> = [
    ["font-family", `var(--font-${style.family ?? groupFamily})`],
    ["font-size", style.fontSize],
    ["line-height", String(style.lineHeight)],
    ["font-weight", String(style.fontWeight)],
  ];
  if (style.letterSpacing !== undefined) out.push(["letter-spacing", style.letterSpacing]);
  return out;
}

/** 段の名前 → その段が持つ文字の型の性質（FORMA 4.0 の部品の互換の別名 components/tokens/fos-aliases.ts が使う）。 */
export function typePropsByStyle(): Map<string, FosTypeProp[]> {
  const out = new Map<string, FosTypeProp[]>();
  for (const group of typeGroups as readonly TypeGroup[]) {
    for (const style of group.styles) out.set(style.name, typeProps(style, group.family).map(([p]) => p));
  }
  return out;
}

/** テーマで変わらないトークンと、light の値の [名前, 値] の並び（:root に置く。順番は固定）。 */
export function tokenDeclarations(theme: FosTheme = "light"): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const [name, value] of Object.entries(colorTokens)) out.push([`--${name}`, value[theme]]);
  for (const [name, value] of Object.entries(fontFamilies)) out.push([`--font-${name}`, value]);
  for (const group of typeGroups as readonly TypeGroup[]) {
    for (const style of group.styles) {
      for (const [prop, value] of typeProps(style, group.family)) out.push([typeVar(style.name, prop), value]);
    }
  }
  for (const [name, value] of Object.entries(spacingTokens)) out.push([`--${name}`, value]);
  for (const [name, value] of Object.entries(radiusTokens)) out.push([`--${name}`, value]);
  for (const [name, value] of Object.entries(shadowTokens)) out.push([`--${name}`, value[theme]]);
  for (const [name, value] of Object.entries(durationTokens)) out.push([`--${name}`, value]);
  for (const [name, value] of Object.entries(easingTokens)) out.push([`--${name}`, value]);
  for (const [name, value] of Object.entries(layoutTokens)) out.push([`--${name}`, value]);
  return out;
}

/** dark で値が替わるトークン（色と影）の [名前, 値] の並び。 */
export function darkDeclarations(): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const [name, value] of Object.entries(colorTokens)) out.push([`--${name}`, value.dark]);
  for (const [name, value] of Object.entries(shadowTokens)) out.push([`--${name}`, value.dark]);
  return out;
}

/**
 * プロダクトの app/theme.css で差しかえてよい CSS 変数（決め 2026-10-22 の6「face-*・earth-*・signal-*、ink を除く地の色、書体」）。
 * 墨（ink・ink-muted・on-ink）・面の上の文字（on-*）・状態の色・ランプ・OS の色・文字の段・余白・角・影・動き・配置は変えない。
 * 地の色・土の地は light と dark で値が違うので、theme.css は dark の値を dark の2つの段（FOS_THEME_SELECTORS）に書ける（PR-4）。
 */
export function overridableVariables(): string[] {
  const ground = new Set(["ground", "surface", "surface-sunk", "grid", "line", "line-strong"]);
  const colors = Object.keys(colorTokens).filter((n) => ground.has(n) || /^(face|earth|signal)-/.test(n));
  return [...colors.map((n) => `--${n}`), ...Object.keys(fontFamilies).map((n) => `--font-${n}`)];
}

/**
 * 差しかえてよい変数のうち、light と dark で値が違う物（地の色・土の地）。theme.css の :root に light の値だけを書くと、
 * dark では FOS の dark の値のまま出る（dark の段の方が強い）。dark も変えるときは dark の2つの段に同じ値を書く。
 */
export function themedOverridableVariables(): string[] {
  const color = new Map(Object.entries(colorTokens).map(([n, v]) => [`--${n}`, v as Themed]));
  return overridableVariables().filter((name) => {
    const value = color.get(name);
    return value !== undefined && value.light !== value.dark;
  });
}

const block = (decls: Array<[string, string]>, indent: string) => decls.map(([n, v]) => `${indent}${n}: ${v};`);

/**
 * tokens.css の中身を作る。:root に light の値・テーマで変わらない値、
 * dark の2つの段（機械の設定が dark・data-theme="dark"）に dark の値（色と影）を置く。data-theme="light" は light に固定する。
 * app/theme.css の差しかえは tokens.css の後に読む。:root に書いた値は light に、dark の段に書いた値は dark に効く。
 */
export function tokensToCss(): string {
  const { darkMedia, darkAttr, lightAttr } = FOS_THEME_SELECTORS;
  return [
    `/* FOS デザインシステム 第${FOS_SOURCE.edition}版のトークン。components/fos/tokens/tokens.ts から作る（npm run tokens:css）。手で書き換えない。 */`,
    `/* fos-tokens ${FOS_TOKENS_VERSION}（正本 tokens.json version ${FOS_SOURCE.tokensVersion}、第${FOS_SOURCE.edition}版、テーマ light・dark） */`,
    "/* layout-* の11は正本に無い第19版の案（画面の型の設計 1.3、決め D1 2026-10-22）。第19版の tokens.json に入ったら写しの試験へ移す */",
    ":root {",
    "  color-scheme: light dark;",
    ...block(tokenDeclarations("light"), "  "),
    "}",
    "",
    "/* 機械の設定が dark のとき（<html data-theme=\"light\"> で light に固定した画面は外す） */",
    `@media ${darkMedia.media} {`,
    `  ${darkMedia.selector} {`,
    ...block(darkDeclarations(), "    "),
    "  }",
    "}",
    "",
    "/* <html data-theme=\"dark\"> で dark に固定した画面 */",
    `${darkAttr} {`,
    "  color-scheme: dark;",
    ...block(darkDeclarations(), "  "),
    "}",
    "",
    `${lightAttr} {`,
    "  color-scheme: light;",
    "}",
    "",
  ].join("\n");
}
