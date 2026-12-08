// lint の失敗を、GitHub の検査の注記（ファイル・行・文）にする（FORMA の #1062。salon#29・#31）。
// プロダクトの CI の lint（.github/workflows/ci.yml）が `npm run lint` の代わりにこれを動かす。見る規則と見るファイルは `npm run lint` と同じ：
//   package.json の scripts.lint が `eslint …`（引数は空白で区切った普通の文字だけ）なら、その引数で動かす（-f・-o の出し方の指定だけは外す）。
//   それ以外の形（`next lint`・`&&` でつなぐなど）は、引数なしの eslint で動かし、食い違いを注意の注記にする（黙って違う物を検査しない。PR-1107 の点検 低4）
// - eslint を `-f json` で動かし、誤り（error）を `::error file=…,line=…,col=…,title=<規則>::<文>` の形で出す。注意（warning）は `::warning`
// - GitHub は1つの手順の注記を、誤りと注意それぞれ10件までしか残さない。誤りが多いときは、ファイルを順に回って9件を選び、10件目に「ほかの誤り」をまとめる。
//   記録（ログ）には誤りを MAX_LOG_PROBLEMS 件まで並べる
// - setup-node が入れる eslint の読み取り（problem matcher）は外す（同じ誤りが2回出る・場所の分からない注記になるため）
// - 誤りがあれば 1 で終わる。eslint が動かなければ、その理由を注記にして eslint の終わりの番号（無ければ 2）で終わる
// - eslint が出した文（stderr・stdout）は、1行ずつ制御の文字を空白にし、頭に「eslint: 」を付けて記録に出す（行の頭の :: が runner の命令にならない。PR-1107 の点検 低3）
// FORMA の AI は、検査の記録ではなく注記だけを読む。ここで注記にしないと、AI は lint で何が落ちたかを知らない
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

// GitHub が1つの手順に残す注記の数（誤り・注意それぞれ）
export const MAX_ANNOTATIONS_PER_LEVEL = 10;
// 記録に並べる数・注記の文の長さの上限
export const MAX_LOG_PROBLEMS = 50;
export const MAX_MESSAGE_CHARS = 2000;
const SUMMARY_MAX_CHARS = 600;

/** ワークフローの命令の文（:: の後ろ）に入れてよい形にする（% と改行を %xx に） */
export function escapeData(value) {
  return String(value).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}

/** ワークフローの命令の項目（file=・title= など）に入れてよい形にする（文の形に加えて : と , を %xx に） */
export function escapeProperty(value) {
  return escapeData(value).replace(/:/g, "%3A").replace(/,/g, "%2C");
}

function positiveInt(value) {
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

/** eslint の JSON（-f json）を、並べた誤りと注意にする。file は cwd からの住所（/ で区切る） */
export function toProblems(results, cwd) {
  const problems = [];
  for (const result of Array.isArray(results) ? results : []) {
    if (!result || typeof result.filePath !== "string") continue;
    const rel = isAbsolute(result.filePath) ? relative(cwd, result.filePath) : result.filePath;
    const file = rel.split(sep).join("/");
    for (const m of Array.isArray(result.messages) ? result.messages : []) {
      if (!m || (m.severity !== 1 && m.severity !== 2)) continue;
      const text = typeof m.message === "string" ? m.message.replace(/\s+$/u, "") : "";
      problems.push({
        file,
        line: positiveInt(m.line),
        column: positiveInt(m.column),
        endLine: positiveInt(m.endLine),
        endColumn: positiveInt(m.endColumn),
        ruleId: typeof m.ruleId === "string" && m.ruleId !== "" ? m.ruleId : null,
        fatal: m.fatal === true,
        severity: m.severity,
        message: text === "" ? "（eslint の文がありません）" : text,
      });
    }
  }
  const order = (a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : (a.line ?? 0) - (b.line ?? 0) || (a.column ?? 0) - (b.column ?? 0));
  return problems.sort(order);
}

function ruleOf(p) {
  return p.ruleId ?? (p.fatal ? "parse-error" : "eslint");
}

// 注記の文：1行目の後ろに規則の名前を足す（FORMA は注記の文だけを読み、題（title）は読まない）
function messageOf(p) {
  const [first, ...rest] = p.message.split("\n");
  const text = [`${first} (${ruleOf(p)})`, ...rest].join("\n");
  return text.length > MAX_MESSAGE_CHARS ? `${text.slice(0, MAX_MESSAGE_CHARS)}…` : text;
}

/** 1つの注記の命令（::error か ::warning） */
export function command(p) {
  const level = p.severity === 2 ? "error" : "warning";
  const props = [`file=${escapeProperty(p.file)}`];
  if (p.line) {
    props.push(`line=${p.line}`);
    if (p.column) props.push(`col=${p.column}`);
    if (p.endLine) props.push(`endLine=${p.endLine}`);
    if (p.endColumn) props.push(`endColumn=${p.endColumn}`);
  }
  props.push(`title=${escapeProperty(ruleOf(p))}`);
  return `::${level} ${props.join(",")}::${escapeData(messageOf(p))}`;
}

// ファイルを順に回って選ぶ（1つのファイルの誤りだけで上限を使い切らない。どのファイルで落ちたかが全て見えるように）
function roundRobin(problems, count) {
  const byFile = new Map();
  for (const p of problems) {
    if (!byFile.has(p.file)) byFile.set(p.file, []);
    byFile.get(p.file).push(p);
  }
  const queues = [...byFile.values()];
  const picked = [];
  for (let i = 0; picked.length < count && queues.some((q) => q.length > i); i += 1) {
    for (const q of queues) if (i < q.length && picked.length < count) picked.push(q[i]);
  }
  return new Set(picked);
}

function where(p) {
  return `${p.file}${p.line ? `:${p.line}` : ""}`;
}

/** 注記の命令の並び。誤りが上限を超えるときは、上限より1つ少なく選び、最後の1つに残りをまとめる */
export function annotations(problems, max = MAX_ANNOTATIONS_PER_LEVEL) {
  const out = [];
  for (const severity of [2, 1]) {
    const list = problems.filter((p) => p.severity === severity);
    if (list.length <= max) {
      out.push(...list.map(command));
      continue;
    }
    if (severity === 1) {
      out.push(...[...roundRobin(list, max)].map(command));
      continue;
    }
    const shown = roundRobin(list, max - 1);
    out.push(...list.filter((p) => shown.has(p)).map(command));
    // 残りは、注記に出ていないファイルの最初の誤りを先に（どのファイルで落ちたかを、まとめの文の長さの中でも全て見せる）
    const shownFiles = new Set([...shown].map((p) => p.file));
    const firsts = new Set();
    for (const p of list) if (!shown.has(p) && !shownFiles.has(p.file) && ![...firsts].some((q) => q.file === p.file)) firsts.add(p);
    const rest = [...firsts, ...list.filter((p) => !shown.has(p) && !firsts.has(p))];
    let summary = `lint の誤りは全部で ${list.length} 件です。GitHub が注記を10件までしか残さないため、ここにまとめた残りの ${rest.length} 件：`;
    const items = [];
    for (const p of rest) {
      const item = `${where(p)} ${ruleOf(p)}`;
      if (summary.length + items.join("、").length + item.length > SUMMARY_MAX_CHARS) break;
      items.push(item);
    }
    summary += items.join("、");
    if (items.length < rest.length) summary += `、ほか ${rest.length - items.length} 件（全ては lint の記録にあります）`;
    out.push(`::error title=${escapeProperty("eslint（ほかの誤り）")}::${escapeData(summary)}`);
  }
  return out;
}

/**
 * 記録（ログ）の1行に入れてよい形にする：制御の文字（\r・\n・タブなどの C0、DEL、C1）と行の区切り（U+2028・U+2029）を空白にする。
 * runner は \r も行の区切りとして読むので、文や住所の中の \r の後ろが「::stop-commands::」などの命令にならないように（PR-1107 の点検 低1）
 */
export function plainLine(value) {
  return String(value).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/gu, " ");
}

/** 記録（ログ）に出す行。誤りを先に、MAX_LOG_PROBLEMS 件まで。どの行も plainLine を通す */
export function logLines(problems, max = MAX_LOG_PROBLEMS) {
  const errors = problems.filter((p) => p.severity === 2);
  const warnings = problems.filter((p) => p.severity === 1);
  const lines = [`lint：誤り ${errors.length} 件・注意 ${warnings.length} 件`];
  const shown = [...errors, ...warnings].slice(0, max);
  for (const p of shown) {
    const first = p.message.split("\n")[0];
    lines.push(plainLine(`- ${p.severity === 2 ? "誤り" : "注意"} ${where(p)}${p.column ? `:${p.column}` : ""} [${ruleOf(p)}] ${first}`));
  }
  if (errors.length + warnings.length > shown.length) lines.push(`（ほか ${errors.length + warnings.length - shown.length} 件）`);
  return lines;
}

/** eslint が出した文を、記録に出してよい行にする（行ごとに plainLine を通し、頭に「eslint: 」。runner は行の頭の空白を飛ばして :: を探すので、空白ではなく文字を付ける） */
export function passthroughLines(text) {
  const lines = String(text).split(/\r\n|\n|\r/u);
  if (lines.at(-1) === "") lines.pop();
  return lines.map((line) => `eslint: ${plainLine(line)}`);
}

// 出し方の指定（この台本が json で受け取るので、lint の引数からは外す）。値を取る物は次の1つも外す
const OUTPUT_FLAGS = new Set(["-f", "--format", "-o", "--output-file"]);
const SAFE_ARG = /^[A-Za-z0-9_@%+=:,./*-]+$/u;

/**
 * package.json の scripts.lint から、eslint に渡す引数を読む。
 * 返すのは { args, mismatch }：args は eslint の引数、mismatch は「lint が eslint の形でない」ときの lint の文（そのときの args は空）。
 * package.json が無い・lint が無いときは、引数なし（mismatch なし）
 */
export function lintArgsOf(pkgText) {
  let script;
  try {
    script = JSON.parse(pkgText)?.scripts?.lint;
  } catch {
    return { args: [], mismatch: null };
  }
  if (typeof script !== "string") return { args: [], mismatch: null };
  const words = script.trim().split(/\s+/u).filter((w) => w !== "");
  if (words[0] !== "eslint" || !words.slice(1).every((w) => SAFE_ARG.test(w))) return { args: [], mismatch: script.slice(0, 200) };
  const args = [];
  for (let i = 1; i < words.length; i += 1) {
    const w = words[i];
    if (OUTPUT_FLAGS.has(w)) {
      i += 1;
      continue;
    }
    if (/^(--format|--output-file)=/u.test(w)) continue;
    args.push(w);
  }
  return { args, mismatch: null };
}

/** eslint が動かなかったときの文（stderr）から、理由の1行（Error を含む最初の行。300字まで）を出す。無ければ null */
export function crashReason(stderr) {
  let line = String(stderr)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => /error/i.test(l) && !/^Oops!/.test(l));
  if (!line) return null;
  line = line.replace(/[。.]+$/u, "");
  return line.length > 300 ? `${line.slice(0, 300)}…` : line;
}

/**
 * eslint を動かして注記を出す。終わりの番号を返す（0：誤りなし、1：誤りあり、ほか：eslint が動かなかった）。
 * deps は試験のため（eslint を動かす口・出す口・作業の置き場）
 */
export function main(deps = {}) {
  const cwd = deps.cwd ?? process.cwd();
  const env = deps.env ?? process.env;
  const write = deps.write ?? ((line) => process.stdout.write(`${line}\n`));
  const args = deps.args ?? process.argv.slice(2);
  const spawn = deps.spawn ?? spawnSync;
  const writeErr = deps.writeErr ?? ((text) => process.stderr.write(text));
  const bin = join(cwd, "node_modules", "eslint", "bin", "eslint.js");
  // setup-node が入れる eslint の読み取りを外す（この後の記録の行を注記にしない）
  write("::remove-matcher owner=eslint-compact::");
  write("::remove-matcher owner=eslint-stylish::");
  // npm run lint と同じ引数で動かす（package.json の scripts.lint）
  let pkgText = null;
  try {
    pkgText = deps.readPackage ? deps.readPackage() : readFileSync(join(cwd, "package.json"), "utf8");
  } catch {
    pkgText = null;
  }
  const lint = pkgText === null ? { args: [], mismatch: null } : lintArgsOf(pkgText);
  if (lint.mismatch !== null) {
    write(`::warning title=${escapeProperty("lint の食い違い")}::${escapeData(`package.json の lint（${lint.mismatch}）が「eslint と引数」の形でないため、CI の lint は引数なしの eslint で動かしました。npm run lint と違う物を検査しているかもしれません。lint を「eslint …」の形にしてください。`)}`);
  }
  if (!deps.spawn && !existsSync(bin)) {
    write(`::error title=eslint::${escapeData("eslint が見つかりません（node_modules/eslint）。npm ci の後に動かしてください。")}`);
    return 2;
  }
  const dir = mkdtempSync(join(env.RUNNER_TEMP || tmpdir(), "eslint-annotate-"));
  try {
    const out = join(dir, "eslint.json");
    // eslint の文（stderr・stdout）は1行ずつ整えて記録に出し（passthroughLines）、動かなかったときの理由の1行を注記にも入れる
    const res = spawn(process.execPath, [bin, "-f", "json", "-o", out, ...lint.args, ...args], { cwd, env, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
    const stdout = typeof res.stdout === "string" ? res.stdout : "";
    const stderr = typeof res.stderr === "string" ? res.stderr : "";
    for (const line of passthroughLines(stdout)) write(line);
    for (const line of passthroughLines(stderr)) writeErr(`${line}\n`);
    const status = typeof res.status === "number" ? res.status : 2;
    let results = null;
    try {
      results = JSON.parse(readFileSync(out, "utf8"));
    } catch {
      results = null;
    }
    if (!Array.isArray(results)) {
      const reason = crashReason(stderr);
      write(`::error title=eslint::${escapeData(`eslint が動きませんでした（終わりの番号 ${status}${res.signal ? `・${res.signal}` : ""}）。${reason ? `eslint の文：${reason}。` : ""}設定（eslint.config.mjs）の誤りや、読めないファイルのことがあります。`)}`);
      return status === 0 ? 2 : status;
    }
    const problems = toProblems(results, cwd);
    for (const line of logLines(problems)) write(line);
    for (const line of annotations(problems)) write(line);
    if (problems.some((p) => p.severity === 2)) return 1;
    // 誤りが無くても eslint が落ちた（--max-warnings など）ときは、その番号で終わる
    return status;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// node scripts/eslint/annotate.mjs で動かしたときだけ動く（試験で読み込んだときは動かない）
function isMain() {
  try {
    return !!process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]);
  } catch {
    return false;
  }
}
if (isMain()) process.exitCode = main();
