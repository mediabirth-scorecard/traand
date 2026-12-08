// プロダクトごとの差しかえ（T08：プロダクト側で差しかえてよいのは色と文字だけ）。
// 入力はプロダクトの設定から来るので、形を確かめてから CSS にする（憲法4）。
// 余白・角・影の名前は受け付けない（形が合わないとして弾く）。

import { z } from "zod";
import {
  colorTokens,
  fontFamilies,
  typeStyles,
  typeVar,
  type ColorTokenName,
  type FontFamilyName,
  type TypeStyleName,
} from "./tokens";

const hexColor = z
  .string()
  .regex(/^#(?:[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/, "色は #RRGGBB か #RRGGBBAA で書いてください。");
// CSS の宣言を抜け出せる文字（; { } < > \ 改行）は受け付けない
const fontStack = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[^;{}<>\\\r\n]+$/, "書体の並びに使えない文字があります。");
const px = z.string().regex(/^\d+(?:\.\d+)?px$/, "大きさは px で書いてください。");
const weight = z.number().int().min(100).max(900).multipleOf(100);
const letterSpacing = z.string().regex(/^-?\d+(?:\.\d+)?(?:em|px)$/, "字間は em か px で書いてください。");

function keysOf<T extends object>(obj: T): [keyof T & string, ...Array<keyof T & string>] {
  return Object.keys(obj) as [keyof T & string, ...Array<keyof T & string>];
}

const colorName = z.enum(keysOf(colorTokens));
const familyName = z.enum(keysOf(fontFamilies));
const styleName = z.enum(keysOf(typeStyles));

const typeStyleOverride = z
  .object({
    family: familyName.optional(),
    fontSize: px.optional(),
    lineHeight: px.optional(),
    fontWeight: weight.optional(),
    letterSpacing: letterSpacing.optional(),
  })
  .strict();

export const themeOverridesSchema = z
  .object({
    colors: z.partialRecord(colorName, hexColor).optional(),
    fonts: z.partialRecord(familyName, fontStack).optional(),
    type: z.partialRecord(styleName, typeStyleOverride).optional(),
  })
  .strict();

export type ThemeOverrides = {
  colors?: Partial<Record<ColorTokenName, string>>;
  fonts?: Partial<Record<FontFamilyName, string>>;
  type?: Partial<
    Record<
      TypeStyleName,
      { family?: FontFamilyName; fontSize?: string; lineHeight?: string; fontWeight?: number; letterSpacing?: string }
    >
  >;
};

/**
 * プロダクトの差しかえを CSS にする。tokens.css の後に読み込む。
 * 形が合わないとき（差しかえてはいけない名前、危ない値）は例外を投げる。
 */
export function themeOverridesToCss(input: ThemeOverrides): string {
  const parsed = themeOverridesSchema.parse(input);
  const lines: string[] = [];
  for (const [name, value] of Object.entries(parsed.colors ?? {})) {
    if (value !== undefined) lines.push(`  --${name}: ${value};`);
  }
  for (const [name, value] of Object.entries(parsed.fonts ?? {})) {
    if (value !== undefined) lines.push(`  --font-${name}: ${value};`);
  }
  for (const [name, style] of Object.entries(parsed.type ?? {}) as Array<[TypeStyleName, z.infer<typeof typeStyleOverride> | undefined]>) {
    if (style === undefined) continue;
    if (style.family !== undefined) lines.push(`  ${typeVar(name, "font-family")}: var(--font-${style.family});`);
    if (style.fontSize !== undefined) lines.push(`  ${typeVar(name, "font-size")}: ${style.fontSize};`);
    if (style.lineHeight !== undefined) lines.push(`  ${typeVar(name, "line-height")}: ${style.lineHeight};`);
    if (style.fontWeight !== undefined) lines.push(`  ${typeVar(name, "font-weight")}: ${style.fontWeight};`);
    if (style.letterSpacing !== undefined) lines.push(`  ${typeVar(name, "letter-spacing")}: ${style.letterSpacing};`);
  }
  if (lines.length === 0) return "";
  return [":root {", ...lines, "}", ""].join("\n");
}
