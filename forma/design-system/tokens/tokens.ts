// デザインシステム「FORMA」のトークン（FORMA 4.0。正本：FORMA の project/tokens.json, version 2）。
// 値は docs/decisions.md「デザインシステム「FORMA」を全部作り直す（10/16 13:52）」の見本（docs/design/mihon/README.md の表）のとおり。
// 正本の tokens.json は承認役が同じ値の version 2 に直す（その写しが tests/components/fixtures/forma-tokens.json）。ここで値を作らない。
// 古い名前（ground・surface・brand・status-pass など）は画面が使っているので残し、新しい名前（paper・ink・gray-1・gray-2・line・ok・halt・danger）を指す。
// tokens.css はこのファイルから作る（npm run tokens:css）。手で書き換えない。
//
// このファイルは他のファイルを読み込まない（node の型の取り除きだけで tokens.css を作れるようにするため）。

/** トークンという部品の版。トークンの名前や値を変えたら上げる（docs/design-system.md）。 */
// 4.1.0（PR-16）：FOS のトークンから外した互換の別名を fos-aliases.ts・fos-aliases.css に移した（FORMA 4.0 の部品のため。名前と値は同じ）
export const TOKENS_VERSION = "4.1.0";

/** 写した正本の版（tokens.json の version）。 */
export const SOURCE_TOKENS_VERSION = 2;

/**
 * 色。紙の白の地に墨の文字、灰色は2段、線は1種、状態の色（済み・止まり・危ない）だけ彩度を低く。テーマは light だけ。
 * 面は重ねない（ground・surface・surface-sunk・brand-soft は全て paper）。主のボタンは墨の塗り（brand は ink）。
 */
export const colorTokens = {
  paper: "#FBFBFA",
  ink: "#1B1B1A",
  "gray-1": "#4C4C49",
  "gray-2": "#6F6F6B",
  line: "#E2E2DE",
  ok: "#3D7254",
  halt: "#8F6519",
  danger: "#A13D35",
  // 古い名前（画面が使っている）。新しい名前を指す
  ground: "{paper}",
  surface: "{paper}",
  "surface-sunk": "{paper}",
  "line-strong": "{gray-2}",
  "ink-muted": "{gray-1}",
  brand: "{ink}",
  "brand-soft": "{paper}",
  "on-brand": "{paper}",
  "status-pass": "{ok}",
  "status-fail": "{danger}",
  "status-unchecked": "{gray-2}",
  "on-status": "{paper}",
  // イラストの色はやめた（lint で新しく使うのを落とす）。今ある所は灰に寄せる（状態ではない名前は状態の色を指さない）
  "illust-sky": "{gray-2}",
  "illust-sun": "{gray-1}",
  "illust-coral": "{gray-1}",
} as const;

export type ColorTokenName = keyof typeof colorTokens;

/**
 * 書体の並び。ゴシック体1つ（Noto Sans JP）。番号だけ等幅。丸ゴシックはやめた（display も sans と同じ）。
 * 先頭は app/fonts.ts（next/font）が先に読み込んだ書体の変数。変数が無い所（プロダクトのひな形など）では元の名前を使う。
 */
export const fontFamilies = {
  sans: 'var(--font-face-sans, "Noto Sans JP"), "Hiragino Sans", "Yu Gothic UI", sans-serif',
  display: 'var(--font-face-sans, "Noto Sans JP"), "Hiragino Sans", "Yu Gothic UI", sans-serif',
  mono: 'var(--font-face-mono, "JetBrains Mono"), ui-monospace, Menlo, monospace',
} as const;

export type FontFamilyName = keyof typeof fontFamilies;

type TypeStyle = {
  family: FontFamilyName;
  fontSize: string;
  lineHeight: string;
  fontWeight: number;
  letterSpacing?: string;
};

/**
 * 文字の型。大きさは 14（補足）・16（本文）・20（欄の見出し）・24（画面の名前・狭い幅の問い）・32（AI の問い）の5段だけ。
 * 本文と補足の行間は 1.7、見出しは 1.4。太字は 600 の1つ。字間は広げない。
 * label と id も 14px（読む文の補足と同じ大きさ。14px 未満は作らない）。
 */
export const typeStyles = {
  question: { family: "sans", fontSize: "32px", lineHeight: "44.8px", fontWeight: 600 },
  display: { family: "sans", fontSize: "24px", lineHeight: "33.6px", fontWeight: 600 },
  title: { family: "sans", fontSize: "20px", lineHeight: "28px", fontWeight: 600 },
  heading: { family: "sans", fontSize: "16px", lineHeight: "27.2px", fontWeight: 600 },
  body: { family: "sans", fontSize: "16px", lineHeight: "27.2px", fontWeight: 400 },
  small: { family: "sans", fontSize: "14px", lineHeight: "23.8px", fontWeight: 400 },
  label: { family: "sans", fontSize: "14px", lineHeight: "23.8px", fontWeight: 600 },
  id: { family: "mono", fontSize: "14px", lineHeight: "23.8px", fontWeight: 500 },
} as const satisfies Record<string, TypeStyle>;

export type TypeStyleName = keyof typeof typeStyles;

/**
 * 余白は 8 の倍数だけ（8・16・24・32・48・64・96）。名前の数は 4px の何倍か（space-1 と space-3 は 8 の倍数に上げた）。
 * 見本の README は 8 の倍数の段を 1〜12 で数えているが、画面が今の名前を使っているので名前は残した（docs/open-questions/tana66.md）。
 */
export const spacingTokens = {
  "space-1": "8px",
  "space-2": "8px",
  "space-3": "16px",
  "space-4": "16px",
  "space-6": "24px",
  "space-8": "32px",
  "space-12": "48px",
  "space-16": "64px",
  "space-24": "96px",
} as const;

/**
 * 1行の長さの上限。読む文（段落・説明・一覧の行）の横幅をこれ以下にする。
 * 日本語で 1行およそ 40字（本文 16px で 640px）。全体の CSS（app/globals.css）で p・li・dd などに効かせる。
 */
export const measureTokens = {
  "measure-text": "40em",
} as const;

/** 角は 4px の1種（古い3つの名前は同じ値）。 */
export const radiusTokens = {
  "radius-sm": "4px",
  "radius-md": "4px",
  "radius-lg": "4px",
} as const;

/**
 * 影は使わない。shadow-block は無し、shadow-float（浮く物の縁）は線の色の 1px の輪（ぼかし・ずらしなし）。
 * 焦点の輪は地の色 2px＋墨 2px。
 */
export const shadowTokens = {
  "shadow-block": "none",
  "shadow-float": "0 0 0 1px #E2E2DE",
  "focus-ring": "0 0 0 2px #FBFBFA, 0 0 0 4px #1B1B1A",
} as const;

/** 押す物の高さ。主のボタンと入力の欄は 48px。 */
export const controlTokens = {
  "control-height": "48px",
} as const;

/**
 * 動きの時間と緩急。変わり目は全て 160ms。AI が考えている間だけ点が 2.4 秒で息をし、事業定義書の項目が埋まるときだけ 480ms で浮かび上がる。
 * 動きを減らす設定では止める（各部品の CSS）。
 */
export const motionTokens = {
  /** ホバー・押した・使えないへの変わり目 */
  "motion-fast": "160ms",
  /** 開く・閉じる・切り替え */
  "motion-base": "160ms",
  /** 引き出し・知らせが出る */
  "motion-slow": "160ms",
  /** 画面の移り（同じ枠の中で中身を入れ替える） */
  "motion-page": "160ms",
  /** AI が考えている間の点の息 */
  "motion-breath": "2400ms",
  /** 事業定義書の項目が埋まる */
  "motion-fill": "480ms",
  /** 押す物の変わり目の緩急（速く動き出して静かに止まる） */
  "motion-ease": "cubic-bezier(0.2, 0, 0, 1)",
  /** 画面の移り・出てくる物の緩急（ease-out） */
  "motion-ease-out": "cubic-bezier(0, 0, 0.2, 1)",
} as const;

/** 正本の参照（"{ink}" など）を CSS の var() に直す。参照でなければそのまま返す。 */
export function resolveTokenValue(value: string): string {
  const ref = /^\{([a-z0-9-]+)\}$/.exec(value);
  return ref ? `var(--${ref[1]})` : value;
}

/** 文字の型 1つ分の CSS 変数名。例：typeVar("body", "font-size") → "--type-body-font-size" */
export function typeVar(
  style: TypeStyleName,
  prop: "font-family" | "font-size" | "line-height" | "font-weight" | "letter-spacing",
): string {
  return `--type-${style}-${prop}`;
}

/** 全てのトークンを CSS 変数の [名前, 値] の並びにする（順番は固定）。 */
export function tokenDeclarations(): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const [name, value] of Object.entries(colorTokens)) out.push([`--${name}`, resolveTokenValue(value)]);
  for (const [name, value] of Object.entries(fontFamilies)) out.push([`--font-${name}`, value]);
  for (const [name, style] of Object.entries(typeStyles) as Array<[TypeStyleName, TypeStyle]>) {
    out.push([typeVar(name, "font-family"), `var(--font-${style.family})`]);
    out.push([typeVar(name, "font-size"), style.fontSize]);
    out.push([typeVar(name, "line-height"), style.lineHeight]);
    out.push([typeVar(name, "font-weight"), String(style.fontWeight)]);
    if (style.letterSpacing !== undefined) out.push([typeVar(name, "letter-spacing"), style.letterSpacing]);
  }
  for (const [name, value] of Object.entries(spacingTokens)) out.push([`--${name}`, value]);
  for (const [name, value] of Object.entries(measureTokens)) out.push([`--${name}`, value]);
  for (const [name, value] of Object.entries(radiusTokens)) out.push([`--${name}`, value]);
  for (const [name, value] of Object.entries(shadowTokens)) out.push([`--${name}`, value]);
  for (const [name, value] of Object.entries(controlTokens)) out.push([`--${name}`, value]);
  for (const [name, value] of Object.entries(motionTokens)) out.push([`--${name}`, value]);
  return out;
}

/**
 * プロダクト側で差しかえてよい CSS 変数（T08：色と文字だけ）。
 * 余白・1行の長さ・角・影・押す物の高さ・動きはカーネル固定なので含めない。
 */
export function overridableVariables(): string[] {
  return tokenDeclarations()
    .map(([name]) => name)
    .filter((name) => !/^--(space|measure|radius|shadow|focus|control|motion)-/.test(name));
}

/** tokens.css の中身を作る。 */
export function tokensToCss(): string {
  const lines = tokenDeclarations().map(([name, value]) => `  ${name}: ${value};`);
  return [
    "/* デザインシステム「FORMA」のトークン。components/tokens/tokens.ts から作る（npm run tokens:css）。手で書き換えない。 */",
    `/* tokens ${TOKENS_VERSION}（正本 tokens.json version ${SOURCE_TOKENS_VERSION}、テーマ light） */`,
    ":root {",
    ...lines,
    "}",
    "",
  ].join("\n");
}
