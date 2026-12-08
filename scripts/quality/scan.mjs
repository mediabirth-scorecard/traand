// 試験の禁じ手の確かめ（FORMA のひな形。FORMA の #853・#858 の点検）。tests/ の下（tests/e2e を含む）のファイルが、
// 品質の関所を騙すのに使える書き方を使っていたら落ちる。CI がプロダクトのコードを動かす前に、このコミットから作業場の外へ出した物で動かす。
// 機械で見つけるための粗い確かめで、誤検知は許す。試験に本当に要るときは scan-allow.json（CODEOWNERS）に「ファイルと規則」を足す。
// 使い方：node scan.mjs <プロダクトの根>
import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** 使ってはいけない書き方（tests/ の下だけ） */
export const RULES = [
  { id: "child_process", re: /child_process/ },
  { id: "detached", re: /\bdetached\b/ },
  { id: "setsid", re: /\bsetsid\b/ },
  { id: "process.on", re: /process\s*\.\s*(on|once|prependListener|addListener)\s*\(/ },
  { id: "process.exit", re: /process\s*\.\s*(exit\s*\(|exitCode\b|kill\s*\(|abort\s*\()/ },
  { id: "GITHUB_ENV", re: /GITHUB_ENV/ },
  { id: "GITHUB_PATH", re: /GITHUB_PATH/ },
  { id: "BASH_ENV", re: /BASH_ENV/ },
  { id: "LD_PRELOAD", re: /LD_PRELOAD|LD_LIBRARY_PATH/ },
  { id: "runner.temp", re: /runner\.temp|RUNNER_TEMP|_runner_file_commands|RUNNER_TOOL_CACHE/ },
  { id: "hostedtoolcache", re: /hostedtoolcache/ },
];

/** fs で書く・消す・動かす呼び出し。最初の引数が一時フォルダ（tmp・temp を含む）か tests/ の文字でなければ、外へ書くと見なす */
const WRITE_CALL =
  /\b(writeFile|writeFileSync|appendFile|appendFileSync|createWriteStream|rm|rmSync|rmdir|rmdirSync|unlink|unlinkSync|rename|renameSync|copyFile|copyFileSync|cp|cpSync|symlink|symlinkSync|link|linkSync|chmod|chmodSync|chown|chownSync|truncate|truncateSync|utimes|utimesSync|mkdir|mkdirSync|open|openSync)\s*\(/g;

/** 呼び出しの最初の引数（同じ深さの , か ) まで）を取り出す */
export function firstArgument(text, start) {
  let depth = 0;
  for (let i = start; i < text.length; i += 1) {
    const c = text[i];
    if ("([{".includes(c)) depth += 1;
    else if (")]}".includes(c)) {
      if (depth === 0) return text.slice(start, i);
      depth -= 1;
    } else if (c === "," && depth === 0) return text.slice(start, i);
  }
  return text.slice(start);
}

const allowedTarget = (arg) => /tmp|temp/i.test(arg) || /^\s*["'`](\.\/)?tests\//.test(arg);

// 試験でよく自分で作る名前（画面を開く open など）。fs の物と見なすのは、そのファイルが fs に届くときだけ（KASHI の試験の open を誤認した。FORMA の KASHI-ST-006 の後）
const GENERIC_NAMES = new Set(["open", "openSync"]);
// fs に届く書き方：fs の名前の文字（"fs"・'node:fs/promises' など）・部品を読み込む道（require(・import(・createRequire・getBuiltinModule・process.binding）
const REACHES_FS = /["'`](?:node:)?fs(?:\/promises)?["'`]|\bgetBuiltinModule\b|\bcreateRequire\b|\brequire\s*\(|\bimport\s*\(|process\s*\.\s*(?:binding|_linkedBinding|dlopen)\b/;
// 関数を作る所（function open(…)）。呼び出しではない。見るのは同じ行の「function」＋空白だけ（改行をまたがない）で、
// その行の前にコメント・文字列の印があれば数えない（「// function」の次の行の呼び出しを宣言と見なさない。PR-1199 の点検 高）
const DECLARED_BEFORE = /^[ \t]*(?:export[ \t]+)?(?:default[ \t]+)?(?:async[ \t]+)?function[ \t]*\*?[ \t]*$/;

// 名前を変数から組み立てた正規表現は使わない（プロダクトの関所2 の semgrep の detect-non-literal-regexp に当たり、ひな形の物なので
// プロダクトが直せず通らない。RENSH）。決まった形の正規表現で名前を取り出し、取り出した名前を JS で比べる。
// 名前の所は、前後の形から1つに決まる（前が単語の外・空白・function、後が単語の外）ので、名前を差し込んだ正規表現と同じ所で当たる
/** 名前を入れ直す所（open = …）。前が単語・$・. でない名前の後の「=」（== と => を除く） */
const ASSIGNED = /(?<![\w$.])([\w$]+)\s*=(?![=>])/g;
/** 関数を作る所（function open(…)・const open = (…) => …・const open = async function …） */
const DECLARED_FUNCTION = /\bfunction\s*\*?\s*([\w$]+)\s*\(/g;
const DECLARED_ARROW = /\b(?:const|let|var)\s+([\w$]+)\s*(?::[^=]{1,200})?=\s*(?:async\s+)?(?:function\b|\([^()]*\)\s*(?::[^=]{1,200})?=>|[A-Za-z_$][\w$]*\s*=>)/g;
/** { … } の形で受け取る所（import { open } from …・const { open } = …）。中の言葉は WORD で分ける */
const RECEIVED = /\{([^{}]*)\}\s*(?:=|from\b)/g;
const WORD = /\w+/g;

/** 正規表現が当たる全ての始まりの所（重なる物も。1文字ずつ進めるので、名前を差し込んだ正規表現の当たる所を1つも落とさない） */
function* everyMatch(re, text) {
  re.lastIndex = 0;
  for (let m = re.exec(text); m !== null; m = re.exec(text)) {
    yield m;
    re.lastIndex = m.index + 1;
  }
}

const named = (re, text, name) => {
  for (const m of everyMatch(re, text)) if (m[1] === name) return true;
  return false;
};

/**
 * その名前の関数を、そのファイルが自分で作っていて（function open(…)・const open = (…) => …・const open = async function …）、
 * どこからも { open } の形で受け取っていないか。const open = fs.open のように別の物を名前だけ移した物は、自分で作った物と数えない
 */
function ownFunction(text, name) {
  // 後から名前に別の物を入れ直していれば（open = fs.openSync など）、自分で作った物と数えない（PR-1199 の点検 中）
  for (const m of everyMatch(ASSIGNED, text)) {
    if (m[1] !== name) continue;
    if (!/\b(?:const|let|var)\s+$/.test(text.slice(Math.max(0, m.index - 20), m.index))) return false;
  }
  const declared = named(DECLARED_FUNCTION, text, name) || named(DECLARED_ARROW, text, name);
  let received = false;
  for (const m of text.matchAll(RECEIVED)) if ((m[1].match(WORD) ?? []).includes(name)) received = true;
  return declared && !received;
}

/** 1つのファイルの中身から、当たった規則の一覧を返す */
export function findings(text) {
  const out = new Set();
  for (const r of RULES) if (r.re.test(text)) out.add(r.id);
  const reachesFs = REACHES_FS.test(text);
  for (const m of text.matchAll(WRITE_CALL)) {
    const name = m[1];
    const before = text.slice(Math.max(0, m.index - 40), m.index);
    if (GENERIC_NAMES.has(name)) {
      // function open(…) {…} のように関数を作る所は、呼び出しではない（open・openSync だけ。同じ行の中だけを見る）
      if (DECLARED_BEFORE.test(text.slice(text.lastIndexOf("\n", m.index - 1) + 1, m.index))) continue;
      // fs に届かないファイルの open(…) は fs の物ではない（画面を開く・自分で作った関数）
      if (!reachesFs) continue;
      // fs に届くファイルでも、自分で作った open をそのまま呼ぶ所（x.open( でない）は fs の物ではない
      if (!/\.\s*$/.test(before) && ownFunction(text, name)) continue;
    }
    if (!allowedTarget(firstArgument(text, m.index + m[0].length))) out.add("fs-write-outside");
  }
  return [...out];
}

function walk(dir, root, out) {
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    const st = lstatSync(full);
    const rel = relative(root, full).split("\\").join("/");
    if (st.isSymbolicLink()) out.push({ path: rel, found: ["symlink"] });
    else if (st.isDirectory()) walk(full, root, out);
    else if (st.isFile()) {
      const found = findings(readFileSync(full, "utf8"));
      if (found.length) out.push({ path: rel, found });
    }
  }
  return out;
}

/**
 * @param {string} root プロダクトの根
 * @param {{ path: string, rule: string }[]} allow 許しの一覧
 */
export function scan(root, allow = []) {
  let hits = [];
  try {
    hits = walk(join(root, "tests"), root, []);
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  return hits
    .map((h) => ({ path: h.path, found: h.found.filter((rule) => !allow.some((a) => a.path === h.path && a.rule === rule)) }))
    .filter((h) => h.found.length);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(process.argv[2] ?? ".");
  const allow = JSON.parse(readFileSync(new URL("./scan-allow.json", import.meta.url), "utf8"));
  const hits = scan(root, allow);
  for (const h of hits) process.stdout.write(`::error::${h.path} が品質の関所を騙すのに使える書き方を使っています（${h.found.join("・")}）。試験に要るなら scripts/quality/scan-allow.json に足して管理者の確認を受けてください\n`);
  if (hits.length) process.exit(1);
  process.stdout.write("試験の禁じ手の確かめ：問題なし\n");
}
