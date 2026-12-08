// build と test の失敗を、GitHub の検査の注記（ファイル・行・文）にする（FORMA の KASHI-ST-006。lint は scripts/eslint/annotate.mjs）。
// プロダクトの CI の build（.github/workflows/ci.yml）が `npm test` と `npm run build` をこれで動かす：
//   node scripts/ci/annotate-run.mjs <名前> -- <コマンド> <引数…>
// - コマンドの出力はそのまま記録に流し、末尾（MAX_KEEP_BYTES）を手元にも持つ
// - 終わりの番号が 0 でなければ、出力から失敗の場所と文を読み取り、`::error file=…,line=…,col=…,title=<名前>::<文>` にする
//   （Next.js の「./app/x.tsx:12:5」の次の行の誤り・読み込めない部品・ページの事前の描画の失敗、vitest の FAIL と「❯ tests/x.test.ts:3:7」）
// - 場所が1つも読めなければ、出力の末尾の行を1つの注記にする（FORMA の AI は注記を読む。「exit code 1」だけにしない）
// - GitHub は1つの手順の注記を誤りで10件までしか残さないので、9件と「ほかに N 件」の1件にする
// - 合否はコマンドと同じ（終わりの番号をそのまま返す）。コマンドが動かなければ、その理由を注記にして 1 で終わる
// 秘密は扱わない（読むのはコマンドの出力だけ。鍵を出力しないのはプロダクトのコードの決まり）
import { spawn } from "node:child_process";
import { realpathSync } from "node:fs";
import { isAbsolute, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const MAX_ANNOTATIONS = 10;
export const MAX_KEEP_BYTES = 1024 * 1024;
export const MAX_MESSAGE_CHARS = 1000;
export const TAIL_LINES = 25;

/** ワークフローの命令の文（:: の後ろ）に入れてよい形にする */
export function escapeData(value) {
  return String(value).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}

/** ワークフローの命令の項目（file=・title= など）に入れてよい形にする */
export function escapeProperty(value) {
  return escapeData(value).replace(/:/g, "%3A").replace(/,/g, "%2C");
}

// 色などの制御の並び（ESC [ … 終わりの文字）と、ほかの制御の文字
const ANSI = /\p{Cc}\[[0-9;?]*[ -/]*[@-~]/gu;
const CONTROL = /[\p{Cc}\p{Cf}]/gu;
const SOURCE = String.raw`\/?[\w@.\-\[\]()+~$]+(?:\/[\w@.\-\[\]()+~$]+)*\.(?:tsx?|jsx?|mjs|cjs|mts|cts|css|scss|json|mdx?|sql)`;
// Next.js：「./app/page.tsx:12:5」（行と桁）・「./app/page.tsx」（行なし）の行の次に誤りの文
const NEXT_AT = new RegExp(String.raw`^\s*(?:\.\/)?(${SOURCE}):(\d+):(\d+)\s*$`, "u");
const NEXT_FILE = new RegExp(String.raw`^\s*\.\/(${SOURCE})\s*$`, "u");
// vitest：「 FAIL  tests/a.test.ts > まとまり > 名前」と「 ❯ tests/a.test.ts:12:7」
const VITEST_FAIL = new RegExp(String.raw`^\s*FAIL\s+(${SOURCE})(?:\s+>\s+(.*))?$`, "u");
const VITEST_AT = new RegExp(String.raw`^\s*(?:❯|›|at\s.*\()?\s*(${SOURCE}):(\d+):(\d+)\)?\s*$`, "u");
const PRERENDER = /Error occurred prerendering page "([^"]{1,200})"/;
const NOISE = /^(?:npm (?:error|ERR!)\s*(?:code|path|workdir|command|A complete log|$)|⎯+|─+|\s*Test Files\s|\s*Duration\s)/;

/** 出力を行にする（色・制御の文字を外す） */
export function cleanLines(text) {
  return String(text)
    .split(/\r?\n/)
    .map((line) => line.replace(ANSI, "").replace(CONTROL, " ").replace(/\s+$/, ""));
}

/** 出力の中のパスを、作業場の中の相対のパスにする。作業場の外・部品の置き場（node_modules）は null */
export function normalizePath(path, cwd) {
  let p = String(path).replace(/\\/g, "/").replace(/^\.\//, "");
  if (isAbsolute(p)) {
    const rel = relative(cwd, p);
    if (rel.startsWith("..") || isAbsolute(rel)) return null;
    p = rel.split(sep).join("/");
  }
  if (p.split("/").some((s) => s === ".." || s === "node_modules" || s === ".next")) return null;
  return p;
}

const shorten = (s) => (s.length > MAX_MESSAGE_CHARS ? `${s.slice(0, MAX_MESSAGE_CHARS)}…` : s);

/** 場所の行の後の、誤りの文（空でない次の1行。コードの抜き出し「 12 | …」「> 12 |」「   | ^」は飛ばす） */
function messageAfter(lines, at) {
  const out = [];
  for (let i = at + 1; i < lines.length && i <= at + 6 && out.length < 1; i += 1) {
    const l = lines[i].trim();
    if (l === "" || /^>?\s*\d*\s*\|/.test(l) || NEXT_AT.test(l) || NEXT_FILE.test(l)) {
      if (out.length > 0) break;
      continue;
    }
    out.push(l);
  }
  return out.join(" ");
}

/** 出力から失敗の場所と文を読み取る（純粋な関数）。同じ物は1つにする */
export function findProblems(text, cwd = process.cwd()) {
  const lines = cleanLines(text);
  const out = [];
  const seen = new Set();
  const add = (p) => {
    const message = shorten(p.message.trim());
    if (message === "") return;
    const key = `${p.file ?? ""}:${p.line ?? ""}:${message}`;
    if (seen.has(key)) return;
    seen.add(key);
    // 場所の分からない物（作業場の外・部品の置き場）は、行と桁も持たない
    out.push({ file: p.file ?? null, line: p.file ? (p.line ?? null) : null, col: p.file ? (p.col ?? null) : null, message });
  };
  let fail = null;
  const flushFail = () => {
    if (fail && fail.message) add(fail);
    fail = null;
  };
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const vf = VITEST_FAIL.exec(line);
    if (vf) {
      flushFail();
      fail = { file: normalizePath(vf[1], cwd), line: null, col: null, message: "", test: vf[2] ?? null };
      continue;
    }
    if (fail) {
      const va = VITEST_AT.exec(line);
      if (va && fail.message) {
        const file = normalizePath(va[1], cwd);
        if (file !== null && (fail.file === null || file === fail.file)) {
          fail.line = Number(va[2]);
          fail.col = Number(va[3]);
          fail.file = file;
          flushFail();
        }
        continue;
      }
      const t = line.trim();
      if (!fail.message && t !== "" && !NOISE.test(t)) fail.message = fail.test ? `${fail.test}：${t}` : t;
      continue;
    }
    const at = NEXT_AT.exec(line);
    if (at) {
      const message = messageAfter(lines, i);
      if (message) add({ file: normalizePath(at[1], cwd), line: Number(at[2]), col: Number(at[3]), message });
      continue;
    }
    const nf = NEXT_FILE.exec(line);
    if (nf) {
      const message = messageAfter(lines, i);
      if (message) add({ file: normalizePath(nf[1], cwd), line: null, col: null, message });
      continue;
    }
    const pr = PRERENDER.exec(line);
    if (pr) {
      const next = messageAfter(lines, i);
      add({ file: null, line: null, col: null, message: `ページ ${pr[1]} の事前の描画（prerender）で落ちました${next ? `：${next}` : ""}` });
    }
  }
  flushFail();
  return out;
}

/** 出力の末尾の意味のある行（場所が読めなかったときの注記の文） */
export function tailSummary(text, max = TAIL_LINES) {
  const lines = cleanLines(text).filter((l) => l.trim() !== "" && !NOISE.test(l.trim()));
  return shorten(lines.slice(-max).join("\n"));
}

/** 注記の行（誤りは9件と「ほかに N 件」の1件まで） */
export function annotations(label, problems, text, status) {
  const title = escapeProperty(label);
  if (problems.length === 0) {
    const tail = tailSummary(text);
    return [`::error title=${title}::${escapeData(`${label} が落ちました（終わりの番号 ${status}）。ファイルと行は読み取れませんでした。出力の末尾：\n${tail || "（出力はありません）"}`)}`];
  }
  const shown = problems.length > MAX_ANNOTATIONS ? problems.slice(0, MAX_ANNOTATIONS - 1) : problems;
  const lines = shown.map((p) => {
    const where = [p.file ? `file=${escapeProperty(p.file)}` : null, p.file && p.line ? `line=${p.line}` : null, p.file && p.col ? `col=${p.col}` : null].filter(Boolean);
    return `::error ${[...where, `title=${title}`].join(",")}::${escapeData(p.message)}`;
  });
  if (shown.length < problems.length) lines.push(`::error title=${title}::${escapeData(`ほかに ${problems.length - shown.length} 件の誤りがあります（記録を見てください）`)}`);
  return lines;
}

/** 動かす（記録に流しながら末尾を持つ）。返すのは終わりの番号 */
export function run(label, cmd, args, { cwd = process.cwd(), write = (s) => process.stdout.write(`${s}\n`) } = {}) {
  return new Promise((done) => {
    let settled = false;
    const resolve = (code) => {
      if (settled) return;
      settled = true;
      done(code);
    };
    let kept = "";
    const keep = (chunk) => {
      kept += chunk.toString("utf8");
      if (kept.length > MAX_KEEP_BYTES) kept = kept.slice(kept.length - MAX_KEEP_BYTES);
    };
    let child;
    try {
      child = spawn(cmd, args, { cwd, stdio: ["ignore", "pipe", "pipe"], shell: false });
    } catch (error) {
      write(`::error title=${escapeProperty(label)}::${escapeData(`${label} を動かせませんでした（${error?.code ?? "unknown"}）`)}`);
      resolve(1);
      return;
    }
    child.stdout.on("data", (c) => {
      process.stdout.write(c);
      keep(c);
    });
    child.stderr.on("data", (c) => {
      process.stderr.write(c);
      keep(c);
    });
    child.on("error", (error) => {
      write(`::error title=${escapeProperty(label)}::${escapeData(`${label} を動かせませんでした（${error?.code ?? "unknown"}）`)}`);
      resolve(1);
    });
    child.on("close", (code, signal) => {
      if (settled) return;
      const status = code ?? (signal ? 1 : 0);
      if (status !== 0) for (const line of annotations(label, findProblems(kept, cwd), kept, signal ? `${status}・${signal}` : status)) write(line);
      resolve(status);
    });
  });
}

export function parseArgs(argv) {
  const sepAt = argv.indexOf("--");
  const label = argv[0];
  if (!label || !/^[A-Za-z0-9 _-]{1,40}$/.test(label) || sepAt !== 1 || argv.length < 3) return null;
  return { label, cmd: argv[2], args: argv.slice(3) };
}

function isMain() {
  try {
    return !!process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]);
  } catch {
    return false;
  }
}
if (isMain()) {
  const parsed = parseArgs(process.argv.slice(2));
  if (!parsed) {
    process.stdout.write("::error title=annotate-run::使い方：node scripts/ci/annotate-run.mjs <名前> -- <コマンド> <引数…>\n");
    process.exitCode = 2;
  } else {
    process.exitCode = await run(parsed.label, parsed.cmd, parsed.args);
  }
}
