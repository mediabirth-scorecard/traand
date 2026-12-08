// FORMA 4.0 の部品のための互換の別名（FORMA 4.0 の名前 → FOS デザインシステム第18版の名前）。
// FOS のトークン（components/fos/tokens/tokens.css）は FOS の名前だけを置く（PR-16 で別名を外した）。
// プロダクトのひな形は FOS のトークンの後にこの fos-aliases.css を読み（templates/product/app/layout.tsx.tpl）、ひな形が
// forma/design-system の直下に届ける FORMA 4.0 の部品（Button・Table・Lamp など）と型（templates/patterns）は、この別名で FOS の値になる。
// FORMA 本体はこのファイルを読まない（画面は全て FOS の名前で書く。tests/components/fos-transition.test.ts が確かめる）。
// fos-aliases.css はこのファイルから作る（npm run tokens:css）。手で書き換えない。
//
// このファイルは他のファイルを型のほかは読み込まない（node の型の取り除きだけで fos-aliases.css を作れるようにするため。
// 文字の段の性質は、作るときに FOS のトークンの typePropsByStyle を渡す）。

import type { FosColorName, FosTypeProp, FosTypeStyleName } from "../fos/tokens/tokens";

/**
 * 色の別名。状態の色は、文字にも点にも使われているので、地の上で 4.5:1 ある「*-ink」を指す
 * （caution の面 #f5bd72 を文字にすると白い地で読めないため）。ok（緑）は FOS の「状態に緑を使わない」に当たるので done-ink。
 */
export const colorAliases = {
  paper: "surface",
  "gray-1": "ink-muted",
  "gray-2": "ink-muted",
  ok: "done-ink",
  halt: "caution-ink",
  danger: "stop-ink",
  brand: "ink",
  "on-brand": "on-ink",
  "brand-soft": "surface-sunk",
  "status-pass": "done-ink",
  "status-fail": "stop-ink",
  "status-unchecked": "ink-muted",
  "on-status": "on-done",
  "illust-sky": "ink-muted",
  "illust-sun": "ink-muted",
  "illust-coral": "ink-muted",
} as const satisfies Record<string, FosColorName>;

/** 文字の型の別名（--type-<古い名前>-* → --type-<FOS の段>-*）。title・heading・body・label は同じ名前の FOS の段になる。 */
export const typeAliases = {
  question: "title",
  display: "title",
  small: "body-sm",
  id: "num-sm",
} as const satisfies Record<string, FosTypeStyleName>;

/** 動きの別名（--motion-* → --dur-* と --ease-*）。 */
export const motionAliases = {
  "motion-fast": "dur-fast",
  "motion-base": "dur-move",
  "motion-slow": "dur-base",
  "motion-page": "dur-move",
  "motion-breath": "dur-breathe",
  "motion-fill": "dur-base",
  "motion-ease": "ease-instrument",
  "motion-ease-out": "ease-instrument",
} as const satisfies Record<string, `dur-${string}` | `ease-${string}`>;

/**
 * FOS に無いが、FORMA 4.0 の部品が使う FORMA の物（値か FOS の名前）。
 * space-24 は FOS の段に無い（96px）。radius-md は FOS の3つに無いので radius-sm。
 */
export const kernelExtras = {
  "space-24": "96px",
  "measure-text": "40em",
  "radius-md": "{radius-sm}",
  "shadow-block": "none",
  "control-height": "48px",
} as const;

/** 正本の参照（"{ink}" など）を CSS の var() に直す。参照でなければそのまま返す。 */
function resolveTokenValue(value: string): string {
  const ref = /^\{([a-z0-9-]+)\}$/.exec(value);
  return ref ? `var(--${ref[1]})` : value;
}

/** 段の名前 → その段が持つ文字の型の性質（FOS のトークンの typePropsByStyle()） */
export type TypePropsByStyle = ReadonlyMap<string, readonly FosTypeProp[]>;

/** 互換の別名の [名前, 値] の並び。値は全て FOS の変数を指す（kernelExtras の値だけは FORMA の値）。 */
export function aliasDeclarations(props: TypePropsByStyle): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const [name, target] of Object.entries(colorAliases)) out.push([`--${name}`, `var(--${target})`]);
  for (const [name, target] of Object.entries(typeAliases)) {
    for (const prop of props.get(target) ?? []) out.push([`--type-${name}-${prop}`, `var(--type-${target}-${prop})`]);
  }
  for (const [name, value] of Object.entries(kernelExtras)) out.push([`--${name}`, resolveTokenValue(value)]);
  for (const [name, target] of Object.entries(motionAliases)) out.push([`--${name}`, `var(--${target})`]);
  return out;
}

/** fos-aliases.css の中身。:root に置く（値は FOS の変数を指すので、FOS の dark の段でもそのまま FOS の dark の値になる） */
export function aliasesToCss(props: TypePropsByStyle): string {
  return [
    "/* FORMA 4.0 の部品のための互換の別名（FORMA 4.0 の名前 → FOS の名前）。components/tokens/fos-aliases.ts から作る（npm run tokens:css）。手で書き換えない。 */",
    "/* FOS のトークン（fos/tokens/tokens.css）の後に読む。FORMA 本体は読まない */",
    ":root {",
    ...aliasDeclarations(props).map(([n, v]) => `  ${n}: ${v};`),
    "}",
    "",
  ].join("\n");
}
