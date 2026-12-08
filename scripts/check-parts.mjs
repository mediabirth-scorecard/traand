// FORMA から取り込んだ部品（デザインシステム・基本モジュール）が書き換えられていないこと、
// プロダクトの差しかえが「色と文字」だけであることを確かめる（FORMA のひな形）。
// 部品の版と指紋は forma.parts.json。新しい版は FORMA が更新の PR で届ける。
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const manifest = JSON.parse(readFileSync(join(root, "forma.parts.json"), "utf8"));
const problems = [];

function listFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listFiles(full));
    else out.push(full);
  }
  return out;
}

// 指紋：部品の中のファイルを、置き場所からの相対パスの順に「パス・改行・中身・改行」でつないだものの SHA-256。
// shallow の部品（fos-core）は、置き場の直下のファイルだけ（下の部品の置き場は、その部品の行が見る）
export function fingerprint(dir, shallow = false) {
  const hash = createHash("sha256");
  const files = shallow ? readdirSync(dir).filter((name) => statSync(join(dir, name)).isFile()) : listFiles(dir).map((f) => relative(dir, f).split("\\").join("/"));
  for (const file of files.sort()) {
    hash.update(`${file}\n`);
    hash.update(readFileSync(join(dir, file)));
    hash.update("\n");
  }
  return hash.digest("hex");
}

for (const part of [...manifest.designSystem.parts, ...manifest.modules]) {
  let actual;
  try {
    actual = fingerprint(join(root, part.path), part.shallow === true);
  } catch {
    problems.push(`${part.name}@${part.version}：${part.path} がありません`);
    continue;
  }
  if (actual !== part.sha256) problems.push(`${part.name}@${part.version}：${part.path} が書き換えられています。FORMA の更新の PR を待ってください`);
}

// shallow の部品（置き場の直下だけを数える行）の下の置き場は、どれも一覧のどれかの部品の置き場であること（知らない置き場を足して、指紋の外に部品を置かない）
const partPaths = new Set(manifest.designSystem.parts.map((p) => p.path));
for (const part of manifest.designSystem.parts.filter((p) => p.shallow === true)) {
  let names = [];
  try {
    names = readdirSync(join(root, part.path)).filter((name) => statSync(join(root, part.path, name)).isDirectory());
  } catch {
    continue;
  }
  for (const name of names) {
    const path = `${part.path}/${name}`;
    if (!partPaths.has(path)) problems.push(`${part.name}@${part.version}：${path} は FORMA の部品の一覧にない置き場です。forma/ の下に置かないでください`);
  }
}

// 差しかえてよい CSS 変数（色と書体）だけ。余白・角・影・動き・配置はカーネル固定
const allowed = new Set(manifest.overridable.variables);
const fixedPrefixes = manifest.overridable.fixedPrefixes;
// app/theme.css に書いてよい段（FOS：light の :root と、dark の2つの段）。前の版の forma.parts.json には無いので、そのときは段を見ない
const blocks = manifest.overridable.blocks ?? null;

// 段の書き方の違い（引用符・空白）をならす（FORMA の lib/provisioning/template.ts の themeBlockKey と同じ）
const blockKey = (preludes) => preludes.map((p) => p.replace(/["'\s]/g, "")).join(" ");

// CSS を段ごとの宣言に分ける（コメントを除き、{ } の入れ子で段の名前をつなぐ）。返すのは [段, 名前（変数か性質）, 値] の並び
export function declarations(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out = [];
  const stack = [];
  let buffer = "";
  for (const ch of text) {
    if (ch === "{") {
      stack.push(buffer.trim());
      buffer = "";
    } else if (ch === "}") {
      for (const d of buffer.split(";")) declare(d);
      stack.pop();
      buffer = "";
    } else if (ch === ";" && stack.length > 0) {
      declare(buffer);
      buffer = "";
    } else buffer += ch;
  }
  function declare(raw) {
    const m = /^\s*(--[a-z0-9-]+|[a-z-]+)\s*:\s*([\s\S]*?)\s*$/.exec(raw);
    if (m) out.push([blockKey(stack), m[1], m[2]]);
  }
  return out;
}

// FORMA のデザインシステムのトークンの名前（届いた tokens.css が宣言する全て：FOS と FORMA 4.0 の色・書体・文字の段・余白・角・影・動き・配置・互換の別名）。
// 宣言してよいのは app/theme.css の決めた変数（allowed）だけで、ほかの CSS・style では1つも宣言しない（決め6。墨・状態の色・余白などを他の所から変えない）。
// プロダクトが自分で決めた名前（例：--salon-gap）は、トークンの名前と前置き（fixedPrefixes）に当たらなければ宣言してよい
const reserved = new Set();
const dsDir = join(root, "forma/design-system");
for (const file of (() => {
  try {
    return listFiles(dsDir).filter((f) => f.endsWith("tokens.css"));
  } catch {
    return [];
  }
})()) {
  for (const m of readFileSync(file, "utf8").matchAll(/(--[a-z0-9-]+)\s*:/g)) reserved.add(m[1]);
}
const isToken = (name) => reserved.has(name) || fixedPrefixes.some((p) => name.startsWith(p));

// CSS のエスケープ（`--\69 nk`・`--i\nk`）を戻してから照らす（書き方を変えて決まりを抜けない）
const unescapeCss = (css) =>
  css.replace(/\\([0-9a-fA-F]{1,6})[ \t\r\n\f]?/g, (_m, hex) => String.fromCodePoint(Number.parseInt(hex, 16))).replace(/\\([^\r\n\f0-9a-fA-F])/g, "$1");

// 見る所：リポジトリの全ての CSS と、画面・部品・ライブラリの TS・TSX（node_modules・.next・FORMA の部品の forma/・スマホの mobile/・
// 検査の台本の scripts/・試験の tests/ を除く）。forma/ の下は指紋で見る
const SKIP = new Set(["node_modules", ".next", ".git", ".vercel", "forma", "mobile", "out", "build", "coverage", "scripts", "tests", "supabase"]);
const scanFiles = readdirSync(root)
  .filter((name) => !SKIP.has(name))
  .flatMap((name) => {
    const full = join(root, name);
    try {
      return statSync(full).isDirectory() ? listFiles(full) : [full];
    } catch {
      return [];
    }
  })
  .filter((f) => !f.split(/[\\/]/).includes("node_modules"));
// TS・TSX では、var(…) で読むほかにトークンの名前を書かない（style のキー・計算したキー・setProperty・cssText・<style> の文字のどれでも、宣言になりうる）
const BARE_VAR = /(?<!var\(\s*)(--[a-z0-9-]+)/g;
const stripComments = (code) => code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
for (const file of scanFiles) {
  const rel = relative(root, file).split("\\").join("/");
  const isTheme = rel === "app/theme.css";
  if (file.endsWith(".css")) {
    const raw = readFileSync(file, "utf8");
    const css = unescapeCss(raw.replace(/\/\*[\s\S]*?\*\//g, ""));
    if (!isTheme) {
      for (const match of css.matchAll(/(--[a-z0-9-]+)\s*:/g)) {
        const name = match[1];
        if (isToken(name)) problems.push(`${rel}：${name} は FORMA のデザインシステムのトークンです。宣言してよいのは app/theme.css の決めた変数だけです（墨・状態の色・余白・角・影・動き・配置は変えない）`);
      }
      continue;
    }
    for (const match of css.matchAll(/(--[a-z0-9-]+)\s*:/g)) {
      const name = match[1];
      if (fixedPrefixes.some((p) => name.startsWith(p))) problems.push(`${rel}：${name} は差しかえられません（余白・角・影・動き・配置は固定）`);
      else if (!allowed.has(name)) problems.push(`${rel}：${name} は差しかえてよい変数ではありません`);
    }
    if (/@import|url\(/i.test(css)) problems.push(`${rel}：theme.css で外のファイルを読み込まないでください`);
    if (/\\/.test(raw.replace(/\/\*[\s\S]*?\*\//g, ""))) problems.push(`${rel}：theme.css にエスケープ（\\）を書かないでください`);
    if (blocks) {
      const found = declarations(css);
      const where = new Map(blocks.map((b) => [b, new Map()]));
      for (const [block, name, value] of found) {
        // 書けるのは決めた変数だけ（角・余白・動きなどの性質を、要素に直に書いて変えない）
        if (!name.startsWith("--")) {
          problems.push(`${rel}：${name} は書けません。theme.css に書けるのは、決めた段の中の差しかえてよい変数だけです`);
          continue;
        }
        if (!where.has(block)) problems.push(`${rel}：${name} を書いてよい段ではありません（${block || "段の外"}）。書けるのは ${blocks.join("・")} だけです`);
        else where.get(block).set(name, value);
      }
      // dark の2つの段（機械の設定が dark・data-theme="dark"）は同じ中身にする（片方だけ替えると、dark の出方が2通りになる）
      const darks = blocks.slice(1).map((b) => where.get(b));
      for (const name of new Set(darks.flatMap((m) => [...m.keys()]))) {
        const values = darks.map((m) => m.get(name));
        if (values.some((v) => v !== values[0])) problems.push(`${rel}：${name} の dark の値を、dark の2つの段（${blocks.slice(1).join("・")}）に同じ値で書いてください`);
      }
    }
    continue;
  }
  if (!/\.(tsx?|jsx?|mjs|cjs)$/.test(file)) continue;
  const code = stripComments(readFileSync(file, "utf8"));
  for (const match of code.matchAll(BARE_VAR)) {
    const name = match[1];
    if (isToken(name)) problems.push(`${rel}：${name} は FORMA のデザインシステムのトークンです。var(${name}) で読むほかに書けません（style のキー・setProperty・cssText・<style> で宣言しない。色と書体は app/theme.css の決めた変数で差しかえる）`);
  }
}

if (problems.length > 0) {
  for (const p of problems) console.error(`::error::${p}`);
  process.exit(1);
}
console.log(`取り込んだ部品 ${manifest.designSystem.parts.length + manifest.modules.length} 個の指紋が合っています`);
