// プロダクトの差しかえ（app/theme.css）を作る（FOS デザインシステム第18版。決め 2026-10-22 の6）。
// 差しかえてよいのは、顔の面（face-*）・土の地（earth-*）・差し色（signal-*）・墨を除く地の色（ground・surface・surface-sunk・grid・line・line-strong）と書体だけ。
// 地の色と土の地は light と dark で値が違うので、dark の値も一緒に書ける（dark の2つの段：機械の設定が dark・<html data-theme="dark">）。
// 墨・面の上の文字（on-*）・状態の色・ランプ・OS の色・文字の段・余白・角・影・動き・配置は受け付けない（形が合わないとして弾く）。
// 入力はプロダクトの設定（ブランドの核）から来るので、形を確かめてから CSS にする（憲法4）。
// プロダクトの自動検査（scripts/check-parts.mjs）は、forma.parts.json の overridable と FOS_THEME_SELECTORS の段で同じ決まりを確かめる。

import { z } from "zod";
import { colorTokens, FOS_THEME_SELECTORS, fontFamilies, overridableVariables, type FosColorName, type FosFontFamilyName } from "./tokens";

const hexColor = z.string().regex(/^#(?:[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/, "色は #RRGGBB か #RRGGBBAA で書いてください。");
// CSS の宣言を抜け出せる文字（; { } < > \ 改行）は受け付けない
const fontStack = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[^;{}<>\\\r\n]+$/, "書体の並びに使えない文字があります。");

/** 差しかえてよい色の名前（--を付けない形）。overridableVariables() と同じ一覧 */
export const FOS_THEME_COLORS = overridableVariables()
  .filter((v) => !v.startsWith("--font-"))
  .map((v) => v.slice(2)) as FosColorName[];

const colorName = z.enum(FOS_THEME_COLORS as [FosColorName, ...FosColorName[]]);
const familyName = z.enum(Object.keys(fontFamilies) as [FosFontFamilyName, ...FosFontFamilyName[]]);

export const fosThemeSchema = z
  .object({
    /** light（:root）の色 */
    colors: z.partialRecord(colorName, hexColor).optional(),
    /** dark の色（dark の2つの段に同じ値で書く）。書かない色は FOS の dark の値のまま */
    dark: z.partialRecord(colorName, hexColor).optional(),
    fonts: z.partialRecord(familyName, fontStack).optional(),
  })
  .strict();

export type FosThemeOverrides = z.infer<typeof fosThemeSchema>;

const decl = (indent: string, name: string, value: string) => `${indent}--${name}: ${value};`;

/**
 * 差しかえを app/theme.css の中身にする（tokens.css の後に読む）。形が合わないとき（差しかえてはいけない名前、危ない値）は例外を投げる。
 * 何も差しかえないときは空の3つの段（説明は app/theme.css のひな形が書く）。
 */
export function fosThemeToCss(input: FosThemeOverrides): string {
  const parsed = fosThemeSchema.parse(input);
  const light: string[] = [];
  for (const [name, value] of Object.entries(parsed.colors ?? {})) if (value !== undefined) light.push(decl("  ", name, value));
  for (const [name, value] of Object.entries(parsed.fonts ?? {})) if (value !== undefined) light.push(decl("  ", `font-${name}`, value));
  const dark = Object.entries(parsed.dark ?? {}).filter((e): e is [string, string] => e[1] !== undefined);
  const { light: root, darkMedia, darkAttr } = FOS_THEME_SELECTORS;
  return [
    `${root} {`,
    ...light,
    "}",
    "",
    `@media ${darkMedia.media} {`,
    `  ${darkMedia.selector} {`,
    ...dark.map(([n, v]) => decl("    ", n, v)),
    "  }",
    "}",
    "",
    `${darkAttr} {`,
    ...dark.map(([n, v]) => decl("  ", n, v)),
    "}",
    "",
  ].join("\n");
}

/** FOS の色の今の値（light・dark）。ブランドの核の画面で、差しかえる前の値として見せる */
export function fosThemeDefaults(): Record<FosColorName, { light: string; dark: string }> {
  return Object.fromEntries(FOS_THEME_COLORS.map((n) => [n, colorTokens[n]])) as Record<FosColorName, { light: string; dark: string }>;
}
