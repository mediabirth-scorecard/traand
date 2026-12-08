// 文字の大きさ・色・余白をトークン（var(--…)）以外で書いたら lint で落とす（T66「守り」、作り手8）。
// 「間」の決まり（10/14 21:25）：くるくる回る印（spinner）と router.refresh の新しい使用も落とす。
// 部品の棚（10/14 21:50）：棚（components/）にある部品を画面で直に作る物（<button>・<table>、自前のボタンの見た目の CSS）も落とす。
// FORMA 4.0（棚66、10/16 13:52）：使ってはいけない見た目（影・グラデーション・イラストの色・丸ゴシック・14px 未満の文字・丸い形・状態の色の面）も落とす。
// FOS 第18版（PR-0、決め D6）：Archivo の見出し（var(--font-display)）は使ってよい。14px 未満の文字は、FOS の文字の型のトークン
// （var(--type-<段>-font-size)。12px は label・index-label）を通した物だけを許し、直書き・代わりの値・トークンでない変数は落とす。
// 棚と元の要素の対応は scripts/eslint/shelf.json。
// CSS／CSS Modules は processor で宣言を取り出し、TSX はインラインの style={{ … }} を見る。
// 今ある直書きは scripts/eslint/token-baseline.json に「ファイル → 宣言 → 数」で残し、
// それを超えて新しく足した物だけを落とす（CI を赤くしないため）。直したら
// `node scripts/eslint/token-baseline.mjs` で数え直す（減らすだけ。増やすときは理由を PR に書く）。
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.resolve(here, "../..");
export const baselinePath = path.join(here, "token-baseline.json");
export const shelf = JSON.parse(readFileSync(path.join(here, "shelf.json"), "utf8"));

// 見る場所（lint-config.json）。FORMA とプロダクトのひな形で、この設定だけが違う。トークンを定義するファイルは見ない
export const lintConfig = JSON.parse(readFileSync(path.join(here, "lint-config.json"), "utf8"));
const SKIP_FILES = new Set(lintConfig.skipFiles ?? []);
const DOC = lintConfig.doc ?? "docs/design-system.md";
/** そのファイルを見るか（dirs の下で、exts の拡張子） */
export const inScope = (scope, file) =>
  Boolean(scope) && scope.dirs.some((d) => file.startsWith(`${d}/`)) && scope.exts.some((e) => file.endsWith(e)) && !SKIP_FILES.has(file);

const SIZE_PROPS = new Set(["font-size", "font", "line-height"]);
const SPACE_PROP = /^(margin|padding)(-(top|right|bottom|left|inline|block)(-(start|end))?)?$|^(gap|row-gap|column-gap)$/;
const COLOR_PROPS = new Set([
  "color",
  "background",
  "background-color",
  "border",
  "border-top",
  "border-right",
  "border-bottom",
  "border-left",
  "border-inline",
  "border-block",
  "border-inline-start",
  "border-inline-end",
  "border-block-start",
  "border-block-end",
  "border-color",
  "border-top-color",
  "border-right-color",
  "border-bottom-color",
  "border-left-color",
  "outline",
  "outline-color",
  "box-shadow",
  "text-decoration",
  "text-decoration-color",
  "caret-color",
  "accent-color",
  "fill",
  "stroke",
]);

const NAMED_COLORS =
  "white|black|red|green|blue|gray|grey|silver|yellow|orange|purple|pink|brown|navy|teal|maroon|olive|lime|aqua|cyan|magenta|fuchsia|gold|beige|ivory|coral|salmon|tomato|crimson|indigo|violet|khaki|lavender|plum|tan|whitesmoke|gainsboro|lightgray|lightgrey|darkgray|darkgrey|dimgray|dimgrey";
const RAW_COLOR = new RegExp(`#[0-9a-f]{3,8}\\b|\\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\\(|(^|[\\s,(])(${NAMED_COLORS})(?=$|[\\s,)])`, "i");
const RAW_LENGTH = /(^|[^\w.#-])-?(\d*\.\d+|\d+)(px|rem|em|pt|ch|ex|vh|vw|vmin|vmax|svh|dvh)\b/i;

function stripVars(value) {
  let v = value;
  let prev;
  // 入れ子の var(--a, var(--b)) も内側から消す
  do {
    prev = v;
    v = v.replace(/var\(\s*--[\w-]+\s*(,[^()]*)?\)/g, " ");
  } while (v !== prev);
  return v;
}

function hasNonZeroLength(v) {
  const re = new RegExp(RAW_LENGTH.source, "gi");
  let m;
  while ((m = re.exec(v))) {
    if (Number(m[2]) !== 0) return true;
  }
  return false;
}

/** 1つの宣言がトークン以外の値か。違反なら種類（"文字"・"余白"・"色"）を返す */
export function rawKind(prop, value) {
  const p = prop.toLowerCase();
  if (p.startsWith("--")) return null;
  const v = stripVars(String(value));
  if (SIZE_PROPS.has(p)) {
    if (hasNonZeroLength(v)) return "文字";
    return null;
  }
  if (SPACE_PROP.test(p)) {
    return hasNonZeroLength(v) ? "余白" : null;
  }
  if (COLOR_PROPS.has(p)) {
    return RAW_COLOR.test(v) ? "色" : null;
  }
  return null;
}

// FORMA 4.0 で使ってはいけない見た目（docs/design/mihon/README.md、decisions.md 10/16 13:52）
const SHADOW_PROPS = new Set(["box-shadow", "text-shadow"]);
const LEN_OR_ZERO = /(^|[\s(,])(-?(?:\d*\.\d+|\d+))(px|rem|em)?(?=$|[\s),])/g;

/** top-level の , で分ける（rgba( , ) の中は分けない） */
function splitTop(value) {
  const out = [];
  let depth = 0;
  let cur = "";
  for (const ch of value) {
    if (ch === "(") depth += 1;
    if (ch === ")") depth -= 1;
    if (ch === "," && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

/** 影か（ずらし・ぼかしが 0 でない）。0 0 0 1px のような縁の輪（線の代わり）は影に数えない */
function isRealShadow(one) {
  const nums = [...one.matchAll(LEN_OR_ZERO)].map((m) => Number(m[2]));
  return nums.length >= 2 && nums.slice(0, 3).some((n) => n !== 0);
}

/** 同じファイルの中で置いた自前の CSS 変数（--x: …）を、使う所（var(--x)）に入れて見る（変数を経由して影などを書く抜け道を塞ぐ） */
function resolveLocals(value, locals) {
  if (!locals) return value;
  let v = value;
  for (let i = 0; i < 5; i += 1) {
    const next = v.replace(/var\(\s*(--[\w-]+)\s*(?:,[^()]*)?\)/g, (all, name) => (Object.hasOwn(locals, name) ? ` ${locals[name]} ` : all));
    if (next === v) break;
    v = next;
  }
  return v;
}

const SMALL_KEYWORDS = /^(xx-small|x-small|small|smaller)$/i;
// 状態の色：FORMA 4.0 の名前（ok・halt・danger・status-*。プロダクトの FORMA 4.0 の部品と互換の別名）と FOS の名前（stop・caution・done とその -ink。PR-16 で
// FORMA 本体の画面を FOS の名前に書き直したので、FOS の名前でも同じく見る）
const STATUS_VARS = /var\(\s*--(ok|halt|danger|status-pass|status-fail|(?:stop|caution|done)(?:-ink)?)(?![\w-])/;

// 文字の大きさのトークン（決め D6）。名前の形ではなく、FOS の tokens.css の :root に実際にある文字の型の名前だけを許す
// （--type-tiny-font-size のような自前の名前を、形だけ合わせて通す抜け道を塞ぐ）。FORMA は components/fos/tokens/、
// プロダクトは forma/design-system/fos/tokens/ にある（プロダクトではこの規則は動かないが、本体は同じファイル）
const TYPE_TOKEN_FILES = ["components/fos/tokens/tokens.css", "forma/design-system/fos/tokens/tokens.css"];
/** tokens.css の最初の :root の段の CSS 変数（名前 → 値。var(--x) は同じ段の中で値に入れる） */
function rootTokens(file) {
  const text = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const at = text.indexOf(":root {");
  if (at < 0) return {};
  const body = text.slice(at + ":root {".length, text.indexOf("\n}", at));
  const raw = Object.fromEntries([...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  const resolve = (v, depth = 0) => (depth > 5 ? v : v.replace(/var\(\s*(--[\w-]+)\s*\)/g, (all, n) => (Object.hasOwn(raw, n) ? resolve(raw[n], depth + 1) : all)));
  return Object.fromEntries(Object.entries(raw).map(([n, v]) => [n, resolve(v)]));
}
const fosTokenFile = TYPE_TOKEN_FILES.map((f) => path.join(repoRoot, f)).find((f) => existsSync(f));
const FOS_ROOT_TOKENS = fosTokenFile ? rootTokens(fosTokenFile) : {};
/** FOS の文字の型の大きさのトークン（--type-<段>-font-size → px の数） */
export const TYPE_SIZE_TOKENS = new Map(
  Object.entries(FOS_ROOT_TOKENS)
    .filter(([n, v]) => /^--type-[a-z0-9-]+-font-size$/.test(n) && /^\d+(\.\d+)?px$/.test(v))
    .map(([n, v]) => [n, Number(v.slice(0, -2))]),
);
/** トークンの名前（FOS の :root にある全て）。font の短い書き方の中の変数はこれか、同じファイルで置いた変数だけ */
export const TOKEN_NAMES = new Set(Object.keys(FOS_ROOT_TOKENS));
/** 画面で使ってよい 14px 未満の文字の型：FOS が 12px で使う段（label・index-label）だけ（決め D6。名前は tokens.css から数える） */
export const SMALL_TYPE_TOKENS = new Set([...TYPE_SIZE_TOKENS].filter(([, px]) => px === 12).map(([n]) => n));
// 移行の間の許し（互換の別名 --type-id-font-size。決め D6 の例外2）は、別名ごと PR-16 で外した
/** FOS の部品そのもの（デザインシステムの写し）。第18版の 13px の段（num-sm・display-sm）を部品の中で使う */
const FOS_PARTS_DIR = "components/fos/";
/**
 * FORMA 4.0 の部品（components/ の直下の部品。プロダクトのひな形が forma/design-system の直下に届ける前の部品）の中だけで通す、
 * その部品のための互換の別名の文字の型（components/tokens/fos-aliases.css。--type-small-*・--type-id-* など → FOS の段の px）。
 * PR-16 で FOS の tokens.css から別名を外したので、FORMA 4.0 の部品はこの別名で FOS の値になる。画面（app/）では通さない（決め D6 の例外2 は外した）
 */
const FORMA4_ALIAS_FILE = "components/tokens/fos-aliases.css";
// どの部品が FORMA 4.0 の部品かは、部品の一覧（components/manifest.ts の importPath）から作る（範囲を閉じる。これから足す部品には通さない。PR-1178 の点検 低2）。
// プロダクトでは一覧が無いので空（プロダクトは forma/design-system を lint で見ない）
const FORMA4_MANIFEST = path.join(repoRoot, "components/manifest.ts");
export const FORMA4_PART_DIRS = existsSync(FORMA4_MANIFEST)
  ? [...readFileSync(FORMA4_MANIFEST, "utf8").matchAll(/importPath:\s*"@\/components\/([A-Z][\w-]*)"/g)].map((m) => `components/${m[1]}/`)
  : [];
const FORMA4_PARTS = { test: (file) => FORMA4_PART_DIRS.some((d) => file.startsWith(d)) };
export const FORMA4_ALIAS_SIZE_TOKENS = (() => {
  const file = path.join(repoRoot, FORMA4_ALIAS_FILE);
  if (!existsSync(file)) return new Map();
  const text = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const out = new Map();
  for (const m of text.matchAll(/(--type-[a-z0-9-]+-font-size)\s*:\s*var\(\s*(--[\w-]+)\s*\)/g)) if (TYPE_SIZE_TOKENS.has(m[2])) out.set(m[1], TYPE_SIZE_TOKENS.get(m[2]));
  return out;
})();
/** 文字の型のトークンを置き直してよいファイル（トークンの元。前は移行の間の値の app/globals.css も許していた。PR-16 で外した） */
const TYPE_TOKEN_DEFINERS = new Set([...TYPE_TOKEN_FILES, "components/tokens/tokens.css", "components/tokens/fos-aliases.css"]);

/** var(--x, 代わり) の「代わり」を残して、変数の名前だけを消す（代わりの値に書いた 12px を見逃さない） */
function keepFallbacks(value) {
  let v = value;
  let prev;
  do {
    prev = v;
    v = v.replace(/var\(\s*--[\w-]+\s*(?:,([^()]*))?\)/g, (_all, fb) => ` ${fb ?? ""} `);
  } while (v !== prev);
  return v;
}

/** 文字の大きさの値が 14px 未満か（px・rem・em・% と言葉の大きさ。var の代わりの値も見る） */
function isSmallSize(raw) {
  const v = keepFallbacks(raw).trim();
  if (SMALL_KEYWORDS.test(v)) return true;
  const px = /(^|[^\w.#-])(\d*\.\d+|\d+)px\b/.exec(v);
  if (px && Number(px[2]) > 0 && Number(px[2]) < 14) return true;
  const rel = /(^|[^\w.#-])(\d*\.\d+|\d+)(rem|em|%)(?![\w-])/.exec(v);
  if (rel) {
    const n = Number(rel[2]);
    const px16 = rel[3] === "%" ? (n / 100) * 16 : n * 16;
    if (n > 0 && px16 < 14) return true;
  }
  return false;
}

/**
 * 1つの宣言が使ってはいけない見た目か。違反なら種類（"影"・"グラデーション"・"イラストの色"・"丸ゴシック"・"小さい文字"・
 * "計算した文字の大きさ"・"トークンでない文字の大きさ"・"文字の型の上書き"・"丸い形"・"状態の色の面"）を返す。locals は同じファイルで置いた自前の CSS 変数（名前 → 値）。
 * file はリポジトリの中の道（app/x.module.css など）。FOS の部品そのもの（components/fos/）と、トークンを置き直してよいファイルの見分けに使う
 */
export function bannedLook(prop, value, locals, file) {
  const p = prop.toLowerCase();
  // 文字の型のトークンの名前を、トークンの元と移行の間の値のほかで置き直さない（--type-label-font-size: 10px で 12px の許しを抜ける道を塞ぐ）
  if (p.startsWith("--")) return TYPE_SIZE_TOKENS.has(p) && !TYPE_TOKEN_DEFINERS.has(file ?? "") ? "文字の型の上書き" : null;
  const v = resolveLocals(String(value), locals);
  if (/var\(\s*--shadow-block\b/.test(v)) return "影";
  if (SHADOW_PROPS.has(p) && splitTop(stripVars(v)).some(isRealShadow)) return "影";
  if ((p === "filter" || p === "backdrop-filter") && /drop-shadow\(/i.test(v)) return "影";
  if (/gradient\(/i.test(v)) return "グラデーション";
  if (/var\(\s*--illust-/.test(v)) return "イラストの色";
  // 丸ゴシックは使わない。--font-display は FOS では Archivo（英字の見出し）なので通す（決め D6）
  if ((p === "font-family" || p === "font") && /maru/i.test(v)) return "丸ゴシック";
  if (p === "font-size" && /calc\(/i.test(v)) return "計算した文字の大きさ";
  if (p === "font-size" && isSmallSize(v)) return "小さい文字";
  if (p === "font-size" || p === "font") {
    const names = [...v.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]);
    // 文字の大きさに使ってよい変数は文字の型のトークンだけ（同じファイルで置いた変数は上で値に入れて見た）。
    // 別のファイルで置いた自前の変数（--tiny: 11px）を経由して、14px 未満の文字を足す抜け道を塞ぐ。短い書き方（font）の中は、トークンの名前なら通す
    const forma4 = FORMA4_PARTS.test(file ?? "");
    const sizeOf = (n) => TYPE_SIZE_TOKENS.get(n) ?? (forma4 ? FORMA4_ALIAS_SIZE_TOKENS.get(n) : undefined);
    if (names.some((n) => (p === "font-size" ? sizeOf(n) === undefined : !TOKEN_NAMES.has(n) && !(forma4 && FORMA4_ALIAS_SIZE_TOKENS.has(n))))) return "トークンでない文字の大きさ";
    // 14px 未満の文字の型は、label・index-label（12px）だけ。FOS の部品そのものは第18版の段を全て使う
    // （FORMA 4.0 の部品の互換の別名は FOS の段の名前でないので、ここでは数えない。FORMA 4.0 の部品が FOS の 13px の段を直に使うのは通さない）
    const inParts = (file ?? "").startsWith(FOS_PARTS_DIR);
    if (!inParts && names.some((n) => (TYPE_SIZE_TOKENS.get(n) ?? 14) < 14 && !SMALL_TYPE_TOKENS.has(n))) return "小さい文字";
  }
  if (p === "font") {
    const m = /(^|[^\w.#-])(\d*\.\d+|\d+)px\b/.exec(keepFallbacks(v));
    if (m && Number(m[2]) > 0 && Number(m[2]) < 14) return "小さい文字";
  }
  if (/^border(-[a-z]+)*-radius$/.test(p) || p === "border-radius") {
    const bare = stripVars(v);
    if ([...bare.matchAll(/(\d*\.\d+|\d+)%/g)].some((m) => Number(m[1]) >= 50)) return "丸い形";
    if ([...bare.matchAll(/(\d*\.\d+|\d+)px\b/g)].some((m) => Number(m[1]) >= 999)) return "丸い形";
  }
  if (/^(background|background-color|background-image)$/.test(p) && /color-mix\(/i.test(v) && STATUS_VARS.test(v)) return "状態の色の面";
  return null;
}

/** CSS の文字列から宣言を取り出す（行・列は1始まり・0始まり） */
export function cssDeclarations(text) {
  // コメントは改行を残して空白にする（行の番号を変えない）
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  const out = [];
  const re = /([-\w]+)\s*:\s*([^;{}]+?)\s*(?=;|\})/g;
  let m;
  while ((m = re.exec(clean))) {
    const before = clean.slice(0, m.index);
    const line = before.split("\n").length;
    const column = m.index - (before.lastIndexOf("\n") + 1);
    out.push({ prop: m[1], value: m[2].replace(/\s+/g, " ").trim(), line, column });
  }
  return out;
}

/** CSS の中のくるくる回る印：1回転する @keyframes と、名前に spin を含むクラス */
export function cssSpinners(text) {
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  const out = [];
  const at = (index) => {
    const before = clean.slice(0, index);
    return { line: before.split("\n").length, column: index - (before.lastIndexOf("\n") + 1) };
  };
  const kf = /@(?:-webkit-)?keyframes\s+([-\w]+)\s*\{/g;
  let m;
  while ((m = kf.exec(clean))) {
    let depth = 1;
    let i = kf.lastIndex;
    while (i < clean.length && depth > 0) {
      if (clean[i] === "{") depth += 1;
      else if (clean[i] === "}") depth -= 1;
      i += 1;
    }
    const body = clean.slice(kf.lastIndex, i);
    if (/rotate[^;{}]*?(-?360deg|-?1turn|-?2turn|-?6\.28\d*rad)/i.test(body)) out.push({ name: `@keyframes ${m[1]}`, ...at(m.index) });
  }
  const sel = /(^|[{};])\s*([^{};@][^{};]*)\{/g;
  while ((m = sel.exec(clean))) {
    const cls = /\.([-\w]*spin[-\w]*)/i.exec(m[2]);
    if (cls) out.push({ name: `.${cls[1]}`, ...at(m.index + m[0].indexOf(m[2]) + cls.index) });
    sel.lastIndex -= 1;
  }
  return out;
}

/** セレクタの中の、棚の部品の見た目を作る名前（要素の名前・クラス名の終わり。shelf.json の cssLooks） */
function shelfLookIn(rawSelector) {
  // [type="button"] のような属性の中の文字は名前として見ない（位置を保つために空白で埋める）
  const selector = rawSelector.replace(/\[[^\]]*\]/g, (a) => " ".repeat(a.length));
  const word = /([.#:]?)([-\w]+)/g;
  let w;
  while ((w = word.exec(selector))) {
    const [, mark, name] = w;
    for (const look of shelf.cssLooks) {
      if (mark === "" && look.elements.includes(name)) return { name, part: look.part, index: w.index };
      if (mark === "." && look.classSuffixes.some((suffix) => name.endsWith(suffix))) return { name: `.${name}`, part: look.part, index: w.index };
    }
  }
  return null;
}

/** 画面の CSS で、棚の部品の見た目を自前で作っている規則（例：.textButton { … }、button { … }） */
export function cssShelfLooks(text) {
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  const out = [];
  const sel = /(^|[{};])\s*([^{};@][^{};]*)\{/g;
  let m;
  while ((m = sel.exec(clean))) {
    const selector = m[2];
    // @keyframes の中の from・to・% は除く
    if (!/^\s*(from|to|[\d.]+%)(\s*,\s*(from|to|[\d.]+%))*\s*$/.test(selector)) {
      const hit = shelfLookIn(selector);
      const look = hit && shelf.cssLooks.find((l) => l.part === hit.part);
      // 棚に部品がまだない押す物（切り替え・タブ・メニューの項目など）は通す
      const allowed = look && (look.allowSelectorParts ?? []).some((part) => selector.includes(part));
      // 見た目を足す宣言（色・面・枠・余白・文字）がある規則だけ。時間や矢印だけの規則は見ない
      const end = clean.indexOf("}", m.index + m[0].length);
      const props = [...clean.slice(m.index + m[0].length, end < 0 ? undefined : end).matchAll(/([-\w]+)\s*:/g)].map((p) => p[1]);
      // lookProps は前方一致（background → background-image、padding → padding-inline-start、border → border-block-end など。PR-609-2 の軽1）
      const addsLook = look && props.some((p) => (look.lookProps ?? []).some((root) => p === root || p.startsWith(`${root}-`)));
      if (hit && !allowed && addsLook) {
        const index = m.index + m[0].indexOf(selector) + hit.index;
        const before = clean.slice(0, index);
        out.push({ name: hit.name, part: hit.part, line: before.split("\n").length, column: index - (before.lastIndexOf("\n") + 1) });
      }
    }
    sel.lastIndex -= 1;
  }
  return out;
}

export function cssViolations(text) {
  return cssDeclarations(text)
    .map((d) => ({ ...d, kind: rawKind(d.prop, d.value) }))
    .filter((d) => d.kind);
}

const camelToKebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
// 数だけ書くと React が px を付ける物
const PX_NUMBER = (p) => SPACE_PROP.test(p) || p === "font-size";

function literalValues(node) {
  if (!node) return [];
  if (node.type === "Literal" && (typeof node.value === "string" || typeof node.value === "number")) return [node];
  if (node.type === "TemplateLiteral" && node.expressions.length === 0) return [node];
  if (node.type === "ConditionalExpression") return [...literalValues(node.consequent), ...literalValues(node.alternate)];
  if (node.type === "LogicalExpression") return literalValues(node.right);
  return [];
}

function nodeValue(node) {
  if (node.type === "TemplateLiteral") return node.quasis[0].value.cooked;
  return node.value;
}

/** TSX の style={{ … }} の違反（AST から） */
function inlineViolation(propName, node) {
  const p = camelToKebab(propName);
  const v = nodeValue(node);
  if (typeof v === "number") {
    if (v !== 0 && PX_NUMBER(p)) return { prop: p, value: `${v}`, kind: p === "font-size" ? "文字" : "余白" };
    return null;
  }
  const kind = rawKind(p, v);
  return kind ? { prop: p, value: String(v).replace(/\s+/g, " ").trim(), kind } : null;
}

export function relFile(filename) {
  return path.relative(repoRoot, filename).split(path.sep).join("/");
}

let baselineCache;
function baseline() {
  if (baselineCache === undefined) {
    // 数え直すとき（token-baseline.mjs）は基準を使わない
    if (process.env.FORMA_TOKEN_BASELINE === "off") return (baselineCache = {});
    try {
      baselineCache = JSON.parse(readFileSync(baselinePath, "utf8")).files ?? {};
    } catch {
      baselineCache = {};
    }
  }
  return baselineCache;
}

export const keyOf = (v) => `${v.prop}: ${v.value}`;

const HEADER = "export const cssDeclarations = ";
const SPIN_HEADER = "export const cssSpinners = ";
const SHELF_HEADER = "export const cssShelfLooks = ";

function readExport(text, header) {
  const line = text.split("\n").find((l) => l.startsWith(header));
  return line ? JSON.parse(line.slice(header.length, line.lastIndexOf(";"))) : [];
}

/** 基準の数を超えた物だけを知らせる */
function reportOverBaseline(context, file, found, messageId) {
  const allowed = { ...(baseline()[file] ?? {}) };
  for (const v of found) {
    if ((allowed[v.key] ?? 0) > 0) {
      allowed[v.key] -= 1;
      continue;
    }
    context.report({ loc: v.loc, messageId, data: { key: v.key, doc: DOC } });
  }
}

const pointLoc = (line, column, length = 1) => ({ start: { line, column }, end: { line, column: column + length } });

const rule = {
  meta: {
    type: "problem",
    docs: { description: "文字の大きさ・色・余白はデザインシステムのトークン（var(--…)）だけを使う" },
    schema: [],
    messages: {
      raw: "{{kind}}の直書きです（{{decl}}）。トークン（var(--…)）を使ってください（{{doc}}）。",
    },
  },
  create(context) {
    const physical = context.physicalFilename ?? context.filename;
    const file = relFile(physical);
    if (!inScope(lintConfig.tokens, file)) return {};
    const allowed = { ...(baseline()[file] ?? {}) };
    const found = [];
    const isCss = file.endsWith(".css");

    return {
      JSXAttribute(node) {
        if (isCss || node.name?.name !== "style") return;
        const expr = node.value?.type === "JSXExpressionContainer" ? node.value.expression : null;
        if (!expr || expr.type !== "ObjectExpression") return;
        for (const prop of expr.properties) {
          if (prop.type !== "Property" || prop.computed) continue;
          const name = prop.key.type === "Identifier" ? prop.key.name : prop.key.type === "Literal" ? String(prop.key.value) : null;
          if (!name) continue;
          for (const lit of literalValues(prop.value)) {
            const v = inlineViolation(name, lit);
            if (v) found.push({ ...v, loc: lit.loc });
          }
        }
      },
      "Program:exit"() {
        if (isCss) {
          const text = context.sourceCode.text;
          for (const d of readExport(text, HEADER)) {
            const kind = rawKind(d.prop, d.value);
            if (kind) {
              found.push({
                prop: d.prop,
                value: d.value,
                kind,
                loc: { start: { line: d.line, column: d.column }, end: { line: d.line, column: d.column + d.prop.length } },
              });
            }
          }
        }
        for (const v of found) {
          const key = keyOf(v);
          if ((allowed[key] ?? 0) > 0) {
            allowed[key] -= 1;
            continue;
          }
          context.report({ loc: v.loc, messageId: "raw", data: { kind: v.kind, decl: key, doc: DOC } });
        }
      },
    };
  },
};

// くるくる回る印（spinner）は使わない。300ms 未満の待ちは印なし、超えたら骨組み（スケルトン）
const spinnerRule = {
  meta: {
    type: "problem",
    docs: { description: "くるくる回る印（spinner）を使わない（T66「間」）" },
    schema: [],
    messages: {
      spinner: "くるくる回る印です（{{key}}）。300ms 未満の待ちは印を出さず、超えたら骨組み（スケルトン）を出してください（{{doc}}）。",
    },
  },
  create(context) {
    const file = relFile(context.physicalFilename ?? context.filename);
    if (!inScope(lintConfig.spinner, file)) return {};
    const found = [];
    const add = (name, loc) => found.push({ key: `spinner: ${name}`, loc });
    if (file.endsWith(".css")) {
      return {
        "Program:exit"() {
          for (const s of readExport(context.sourceCode.text, SPIN_HEADER)) add(s.name, pointLoc(s.line, s.column, s.name.length));
          reportOverBaseline(context, file, found, "spinner");
        },
      };
    }
    const SPIN = /spin/i;
    return {
      JSXOpeningElement(node) {
        const n = node.name.type === "JSXIdentifier" ? node.name.name : node.name.type === "JSXMemberExpression" ? node.name.property.name : "";
        if (SPIN.test(n)) add(`<${n}>`, node.name.loc);
      },
      JSXAttribute(node) {
        if (node.name?.name !== "className" || node.value?.type !== "Literal") return;
        const cls = String(node.value.value).split(/\s+/).find((c) => SPIN.test(c));
        if (cls) add(`.${cls}`, node.value.loc);
      },
      MemberExpression(node) {
        // styles.spinner のような CSS Modules の参照
        if (!node.computed && node.property.type === "Identifier" && SPIN.test(node.property.name) && node.object.type === "Identifier" && /styles?|css|classes/i.test(node.object.name)) {
          add(`.${node.property.name}`, node.property.loc);
        }
      },
      "Program:exit"() {
        reportOverBaseline(context, file, found, "spinner");
      },
    };
  },
};

// router.refresh で画面全体を描き直さない。変わった所だけ変える（楽観的な表示＋失敗なら戻す）
const refreshRule = {
  meta: {
    type: "problem",
    docs: { description: "router.refresh を新しく使わない（T66「間」）" },
    schema: [],
    messages: {
      refresh: "画面全体の描き直しです（{{key}}）。変わった所だけ変えてください（楽観的な表示＋失敗なら戻す。{{doc}}）。",
    },
  },
  create(context) {
    const file = relFile(context.physicalFilename ?? context.filename);
    if (!inScope(lintConfig.refresh, file)) return {};
    const found = [];
    return {
      CallExpression(node) {
        const c = node.callee;
        if (c.type !== "MemberExpression" || c.computed || c.property.type !== "Identifier" || c.property.name !== "refresh") return;
        const o = c.object;
        const isRouter =
          (o.type === "Identifier" && /router/i.test(o.name)) ||
          (o.type === "CallExpression" && o.callee.type === "Identifier" && o.callee.name === "useRouter");
        if (isRouter) found.push({ key: "router.refresh()", loc: c.property.loc });
      },
      "Program:exit"() {
        reportOverBaseline(context, file, found, "refresh");
      },
    };
  },
};

// 棚（components/）にある部品は、画面で直に作らない（T66 部品の棚、10/14 21:50）
const shelfRule = {
  meta: {
    type: "problem",
    docs: { description: "部品の棚（components/）にある部品を画面で直に作らない（T66 部品の棚）" },
    schema: [],
    messages: {
      shelf: "棚にある部品を直に作っています（{{key}}）。{{part}}（{{importPath}}）を使ってください（{{doc}}）。",
      shelfFos: "棚にある部品を直に作っています（{{key}}）。FOS の {{part}}（{{fosImportPath}}）を使ってください。まだ FOS に作り直していない画面は {{importPath}} のままでかまいません（{{doc}}）。",
    },
  },
  create(context) {
    const file = relFile(context.physicalFilename ?? context.filename);
    if (!inScope(lintConfig.shelf, file)) return {};
    const found = [];
    const byElement = new Map(shelf.elements.map((e) => [e.element, e]));
    const byPart = new Map(shelf.elements.map((e) => [e.part, e]));
    const report = () => {
      const allowed = { ...(baseline()[file] ?? {}) };
      for (const v of found) {
        if ((allowed[v.key] ?? 0) > 0) {
          allowed[v.key] -= 1;
          continue;
        }
        const e = byPart.get(v.part);
        // FOS の部品の住所（shelf.json の fosImportPath。FORMA 本体だけ。ひな形の棚は部品の住所が1つ）があれば、そちらを先に示す
        if (e?.fosImportPath) context.report({ loc: v.loc, messageId: "shelfFos", data: { key: v.key, part: v.part, fosImportPath: e.fosImportPath, importPath: e.importPath, doc: DOC } });
        else context.report({ loc: v.loc, messageId: "shelf", data: { key: v.key, part: v.part, importPath: e?.importPath ?? "@/components", doc: DOC } });
      }
    };
    if (file.endsWith(".css")) {
      return {
        "Program:exit"() {
          for (const l of readExport(context.sourceCode.text, SHELF_HEADER)) {
            found.push({ key: `shelf css: ${l.name}`, part: l.part, loc: pointLoc(l.line, l.column, l.name.length) });
          }
          report();
        },
      };
    }
    const usesAllowedCall = (node, calls) =>
      calls.length > 0 &&
      node.attributes.some((a) => {
        if (a.type !== "JSXAttribute" || a.name?.name !== "className" || a.value?.type !== "JSXExpressionContainer") return false;
        let ok = false;
        const walk = (n) => {
          if (!n || typeof n !== "object" || ok) return;
          if (n.type === "CallExpression" && n.callee.type === "Identifier" && calls.includes(n.callee.name)) ok = true;
          for (const k of Object.keys(n)) if (k !== "parent" && k !== "loc" && k !== "range") {
            const v = n[k];
            if (Array.isArray(v)) v.forEach(walk);
            else if (v && typeof v.type === "string") walk(v);
          }
        };
        walk(a.value.expression);
        return ok;
      });
    // 棚に部品がまだない押す物（role=switch・tab・menuitem・option、aria-pressed・aria-expanded・popoverTarget）は通す
    const allowedByRole = (node, when) =>
      Boolean(when) &&
      node.attributes.some((a) => {
        if (a.type !== "JSXAttribute" || a.name?.type !== "JSXIdentifier") return false;
        if ((when.attributes ?? []).includes(a.name.name)) return true;
        return a.name.name === "role" && a.value?.type === "Literal" && (when.roles ?? []).includes(String(a.value.value));
      });
    return {
      JSXOpeningElement(node) {
        if (node.name.type !== "JSXIdentifier") return;
        const e = byElement.get(node.name.name);
        if (!e || usesAllowedCall(node, e.allowClassCalls) || allowedByRole(node, e.allowWhen)) return;
        found.push({ key: `shelf: <${e.element}>`, part: e.part, loc: node.name.loc });
      },
      "Program:exit"() {
        report();
      },
    };
  },
};

// 使ってはいけない見た目（FORMA 4.0、棚66。FOS 第18版で D6 のとおり直した）：影・グラデーション・イラストの色・丸ゴシック・
// トークンを通さない 14px 未満の文字を新しく足さない。
// 今ある分は基準（look-baseline/ の下、画面のファイルごとに1つの JSON）に数えてあり、新しく足した物だけを落とす。
// 直して記録より減ったら、そのファイルの記録を直すよう求める（node scripts/eslint/look-baseline.mjs で数え直す）。
// 記録をファイルごとに分けるのは、別の画面を直した PR どうしが記録で衝突しないため（#847）。全体と種類ごとの数は保存せず、検査のときに数える
export const lookBaselineDir = path.join(here, "look-baseline");
/** 画面のファイル（例 app/x/y.module.css）の記録の置き場（look-baseline/app/x/y.module.css.json） */
export const lookBaselineFile = (file) => path.join(lookBaselineDir, `${file}.json`);
const lookBaselineCache = new Map();
function lookBaseline(file) {
  if (process.env.FORMA_LOOK_BASELINE === "off") return {};
  if (!lookBaselineCache.has(file)) {
    let rec = {};
    try {
      rec = JSON.parse(readFileSync(lookBaselineFile(file), "utf8"));
    } catch {
      rec = {};
    }
    lookBaselineCache.set(file, rec && typeof rec === "object" && !Array.isArray(rec) ? rec : {});
  }
  return lookBaselineCache.get(file);
}
/** look-baseline/ の下の記録を全部読む（{ 画面のファイル: { "プロパティ: 値": 数 } }）。全体と種類ごとの数はここから数える */
export function readLookBaseline(dir = lookBaselineDir) {
  const out = {};
  const walk = (d) => {
    let entries;
    try {
      entries = readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.name.endsWith(".json")) out[path.relative(dir, full).split(path.sep).join("/").slice(0, -".json".length)] = JSON.parse(readFileSync(full, "utf8"));
    }
  };
  walk(dir);
  return Object.fromEntries(Object.keys(out).sort().map((f) => [f, out[f]]));
}

const lookRule = {
  meta: {
    type: "problem",
    docs: { description: "使ってはいけない見た目（影・グラデーション・イラストの色・丸ゴシック・トークンを通さない 14px 未満の文字・丸い形・状態の色の面）を足さない（FORMA 4.0・FOS 第18版）" },
    schema: [],
    messages: {
      look: "{{kind}}です（{{decl}}）。FORMA の画面では使いません。線と余白で区切り、色と文字の大きさはトークンだけ（14px 未満は文字の型のトークン var(--type-label-font-size) などを通す）、浮く物の影は var(--shadow-float) だけにしてください（docs/design-system.md「使ってはいけない見た目の lint」）。",
      fewer: "記録より {{n}} 件減りました（{{decl}}）。node scripts/eslint/look-baseline.mjs で数え直し、{{record}} を直してください（減らすだけ）。",
    },
  },
  create(context) {
    const file = relFile(context.physicalFilename ?? context.filename);
    if (!inScope(lintConfig.look, file)) return {};
    const isCss = file.endsWith(".css");
    const found = [];
    let locals;
    const push = (prop, value, loc) => {
      const kind = bannedLook(prop, value, locals, file);
      if (kind) found.push({ kind, key: `${prop}: ${String(value).replace(/\s+/g, " ").trim()}`, loc });
    };
    return {
      JSXAttribute(node) {
        if (isCss || node.name?.name !== "style") return;
        const expr = node.value?.type === "JSXExpressionContainer" ? node.value.expression : null;
        if (!expr || expr.type !== "ObjectExpression") return;
        for (const prop of expr.properties) {
          if (prop.type !== "Property" || prop.computed) continue;
          const name = prop.key.type === "Identifier" ? prop.key.name : prop.key.type === "Literal" ? String(prop.key.value) : null;
          if (!name) continue;
          for (const lit of literalValues(prop.value)) {
            const v = nodeValue(lit);
            if (typeof v === "string") push(camelToKebab(name), v, lit.loc);
            else if (typeof v === "number" && camelToKebab(name) === "font-size") push("font-size", `${v}px`, lit.loc);
          }
        }
      },
      "Program:exit"() {
        if (isCss) {
          const decls = readExport(context.sourceCode.text, HEADER);
          locals = {};
          for (const d of decls) if (d.prop.startsWith("--")) locals[d.prop] = String(d.value);
          for (const d of decls) push(d.prop, d.value, pointLoc(d.line, d.column, d.prop.length));
        }
        const allowed = { ...lookBaseline(file) };
        for (const v of found) {
          if ((allowed[v.key] ?? 0) > 0) {
            allowed[v.key] -= 1;
            continue;
          }
          context.report({ loc: v.loc, messageId: "look", data: { kind: v.kind, decl: v.key } });
        }
        // 直して記録より減ったら、記録を直すよう求める（記録が実物より多いと、その分だけ新しく足しても通ってしまう）
        const record = `scripts/eslint/look-baseline/${file}.json`;
        for (const [decl, n] of Object.entries(allowed)) {
          if (typeof n === "number" && n > 0) context.report({ loc: pointLoc(1, 0), messageId: "fewer", data: { n: String(n), decl, record } });
        }
      },
    };
  },
};

// CSS を「宣言の一覧を持つ JS」に変えて、上の規則に渡す
const cssProcessor = {
  meta: { name: "forma-css-declarations" },
  preprocess(text) {
    return [
      {
        text: `${HEADER}${JSON.stringify(cssDeclarations(text))};\n${SPIN_HEADER}${JSON.stringify(cssSpinners(text))};\n${SHELF_HEADER}${JSON.stringify(cssShelfLooks(text))};\n`,
        filename: "0.js",
      },
    ];
  },
  postprocess(messages) {
    // 取り出した JS そのものへの指摘（規則の外）は捨て、この規則の指摘だけを返す
    return messages.flat().filter((m) => ["forma/no-raw-style", "forma/no-spinner", "forma/use-shelf", "forma/no-banned-look"].includes(m.ruleId));
  },
  supportsAutofix: false,
};

const plugin = {
  meta: { name: "forma" },
  rules: { "no-raw-style": rule, "no-spinner": spinnerRule, "no-router-refresh": refreshRule, "use-shelf": shelfRule, "no-banned-look": lookRule },
  processors: { css: cssProcessor },
};

export default plugin;
