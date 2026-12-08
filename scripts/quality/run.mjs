// 品質の関所（FORMA のひな形。FORMA の #853）。組み立てた本番の形（next build の後の next start）を Playwright の Chromium で開いて計り、
// 基準の表（bar.json）で判定するまでを、この1つの process のメモリの中で行う。合否はこの process の終わりの値（0＝合格、1＝赤）。
// 結果のファイル（--record）は記録として書くだけで、判定には使わない（#858 の点検 中1）。
// 計る仕事（FORMA の #870）：CI はこのファイルを、組み立て（build）とは別の機械の別の仕事（test）で、root の置き場に置いた道具から
// runner の利用者で動かす。プロダクトのコード（計るサーバーとプロダクトの通しの動き）は、sudo の無い別の利用者（--app-user・--e2e-user）で動かし、
// 止めるときはその利用者の process を全て止める（pkill -u。組の外へ逃げた孫も止まる）。利用者を渡さないとき（FORMA の試験）は同じ利用者で動かす。
// 順番（子より後で何も読み込まない・立てない）：
//   1. 要る物を全て読み込む（判定・基準の表・ひな形の通しの動き・計る画面の一覧・Playwright・axe-core）。ブラウザを立てる
//   2. サーバー（next start）を立て、計る画面（scripts/quality/screens.json と tests/e2e/*.screens.json。処理ではなくデータ）を
//      幅 1440 と 390 で開き、LCP・ずれ（CLS）・一瞬だけ出る印・axe の問題の数を計り、見出しを押して反応（INP）を計る。ブラウザを閉じる
//   3. 通しの動き（e2e）を1本ずつ別の組の子（e2e-child.mjs）で動かす。ひな形の通しの動きの子は tests/e2e を読まない。
//      プロダクトの tests/e2e/*.e2e.mjs は、この process では読み込まない
//   4. メモリの中で判定し、終わりの値を決める
// CI はこのファイルを、このコミットの git の記録から root の置き場（/opt/forma-quality/tools）へ出してから動かす（.github/workflows/ci.yml の test）。
// 使い方：node <道具の置き場>/scripts/quality/run.mjs --root <道具の置き場（tests/e2e を含む）> --global <計る道具の置き場の node_modules（CI は /opt/forma-quality/npm/node_modules）>
//   [--app <組み立てた物>（既定は --root）] [--app-user <サーバーの利用者> --e2e-user <通しの動きの利用者> --e2e-home <その利用者の置き場>] [--record <記録の JSON>]
// - Playwright と axe-core はプロダクトの依存に入れず、CI が版を固定して計る道具だけの置き場（root の物）に入れる。版が違えば止まる（FORMA の docs/adr/0020）
// - 外へはつながない：ブラウザは計るサーバー（127.0.0.1）以外への通信を止める。本物の鍵・DB は使わない
// - 計る物差しは FORMA の scripts/design-audit（measure.mjs・quality.mjs）と同じ。丸めない
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { flows as templateFlows } from "./flows.mjs";
import { judge } from "./judge.mjs";

/** このファイルを置いた所（CI では作業場の外へ出した、このコミットの中身） */
export const TOOLS_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** CI が入れる版（.github/workflows/ci.yml と同じ。違う物が読まれたら止まる） */
export const PLAYWRIGHT_VERSION = "1.60.0";
export const AXE_VERSION = "4.14.0";

/** 通しの動き1本の時間の上限（これを超えたら子の process ごと止めて、落ちたと数える） */
export const FLOW_TIMEOUT_MS = 60_000;

/** 計る幅（FORMA の画像と同じ 1440 と 390） */
export const WIDTHS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

/** 読み込みの印と数える物（FORMA の scripts/design-audit/quality-bar.mjs と同じ） */
export const LOADING_MARK_SELECTOR = '[aria-busy="true"],[role="progressbar"],[data-skeleton]';
/** 一瞬だけ出る印：出てから消えるまでがこれより短い物 */
export const FLASH_MS = 300;
/** 見出しを押すとき、押さない物の中にある見出しは選ばない */
const INTERACTIVE_SELECTOR = 'a,button,input,select,textarea,summary,label,[role="button"],[role="link"],[tabindex]:not([tabindex="-1"]),[contenteditable="true"]';

/** 反応（INP）：押した操作の Event Timing の長さの一番長い物。記録が無ければ計れていない（null） */
export function inpFrom(entries) {
  const ok = (entries ?? [])
    .filter((e) => e && (e.kind === "first-input" || (e.interactionId ?? 0) > 0))
    .map((e) => e.duration)
    .filter((d) => typeof d === "number" && Number.isFinite(d));
  return ok.length ? Math.max(...ok) : null;
}

/** ずれ（CLS）：押した直後の物を除いた、全てのずれの合計（Web Vitals の窓ごとの最大より厳しいか同じ） */
export function clsFrom(shifts) {
  return (shifts ?? []).filter((s) => !s.recent).reduce((a, s) => a + s.value, 0);
}

/** 読み込みの印が出た・消えたの記録から、一瞬だけ出た印を数える（FORMA の countFlashes と同じ） */
export function countFlashes(events, minMs = FLASH_MS) {
  const shownAt = new Map();
  let flashes = 0;
  for (const e of [...(events ?? [])].sort((a, b) => a.t - b.t)) {
    if (e.on) {
      if (!shownAt.has(e.id)) shownAt.set(e.id, e.t);
    } else if (shownAt.has(e.id)) {
      if (e.t - shownAt.get(e.id) < minMs) flashes += 1;
      shownAt.delete(e.id);
    }
  }
  return flashes;
}

/** 計るサーバーと同じ元（origin）への通信か。ほかは止める */
export function isSameOrigin(url, base) {
  try {
    return new URL(url).origin === new URL(base).origin;
  } catch {
    return false;
  }
}

/** エラーの文は1行・200字まで（入力の中身や長いスタックを残さない） */
export const shortError = (error) => String(error?.message ?? error).split("\n")[0].slice(0, 200);

/** 計る画面の住所の形：/ で始まる同じサーバーの住所だけ（// や \ や空白を含む物は断る） */
export function validScreen(path) {
  return typeof path === "string" && path.length <= 200 && /^\/(?!\/)[^\s\\]*$/.test(path);
}

/**
 * 計る画面の一覧を、データ（JSON）だけから集める。処理（.mjs）は読み込まない。
 * scripts/quality/screens.json（ひな形）と tests/e2e/*.screens.json（プロダクトが足した物）。形が違えば止まる
 */
export function loadScreens(toolsRoot = TOOLS_ROOT) {
  const files = [join(toolsRoot, "scripts/quality/screens.json")];
  const dir = join(toolsRoot, "tests/e2e");
  if (existsSync(dir)) {
    for (const name of readdirSync(dir).sort()) if (name.endsWith(".screens.json")) files.push(join(dir, name));
  }
  const screens = [];
  for (const file of files) {
    const list = JSON.parse(readFileSync(file, "utf8"));
    if (!Array.isArray(list)) throw new Error(`計る画面の一覧の形が違います：${file.slice(toolsRoot.length)}`);
    for (const path of list) {
      if (!validScreen(path)) throw new Error(`計る画面の住所の形が違います：${String(path).slice(0, 80)}`);
      if (!screens.includes(path)) screens.push(path);
    }
  }
  return screens;
}

const STRIPPED_ENV = /^(GITHUB_(OUTPUT|ENV|PATH|STEP_SUMMARY|STATE)|ACTIONS_.*|NODE_OPTIONS)$/;
/** 子の process とサーバーに渡す環境。CI の記録のファイル（次の手順の環境や結果を書ける所）と NODE_OPTIONS は渡さない */
export function childEnv(env = process.env) {
  return Object.fromEntries(Object.entries(env).filter(([k]) => !STRIPPED_ENV.test(k)));
}

/** sudo と pkill の場所（PATH に頼らない） */
export const SUDO = "/usr/bin/sudo";
export const PKILL = "/usr/bin/pkill";
export const PGREP = "/usr/bin/pgrep";

/**
 * 別の利用者で動かす形にする：sudo -n -u <利用者> -- /usr/bin/env -i <環境> node <引数>。
 * 環境は childEnv() に、その利用者の置き場を HOME・TMPDIR として足した物だけ（runner の HOME や一時フォルダを使わせない）
 */
export function asUser(user, home, args, env = childEnv()) {
  const pairs = Object.entries({ ...childEnv(env), HOME: home, TMPDIR: home }).map(([k, v]) => `${k}=${v}`);
  return [SUDO, ["-n", "-u", user, "--", "/usr/bin/env", "-i", ...pairs, process.execPath, ...args]];
}

/** その利用者の process を全て止め、消えるまで待つ（最大 5 秒）。組の外へ逃げた孫も止まる */
export function stopUser(user) {
  for (let i = 0; i < 50; i += 1) {
    spawnSync(SUDO, ["-n", PKILL, "-KILL", "-u", user], { stdio: "ignore" });
    if (spawnSync(PGREP, ["-u", user], { stdio: "ignore" }).status !== 0) return;
    spawnSync("/usr/bin/sleep", ["0.1"]);
  }
  throw new Error(`利用者 ${user} の process を止められませんでした`);
}

const killGroup = (pid) => {
  try {
    process.kill(-pid, "SIGKILL");
  } catch {
    // もう終わっている
  }
};

/**
 * 子の process を別の組（process group）で動かし、終わったら組ごと止める。時間の上限を超えたら組ごと止めて timedOut。
 * user を渡すと、その利用者で動かし（asUser）、終わったら・時間を超えたらその利用者の process を全て止める（stopUser）
 * @returns {Promise<{ code: number | null, timedOut: boolean, stdout: string, stderr: string }>}
 */
export function runChild(args, { cwd, env = childEnv(), timeoutMs = FLOW_TIMEOUT_MS, user = null, home = null } = {}) {
  return new Promise((ok) => {
    const [cmd, argv] = user ? asUser(user, home, args, env) : [process.execPath, args];
    const child = spawn(cmd, argv, { cwd, env: user ? { PATH: "/usr/bin:/bin" } : env, detached: true, stdio: ["ignore", "pipe", "pipe"] });
    const stop = () => {
      killGroup(child.pid);
      if (user) {
        try {
          stopUser(user);
        } catch {
          // 止められない process は、この仕事の機械ごと捨てられる。合否は子の終わりの値で決める
        }
      }
    };
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    child.stdout.on("data", (d) => (stdout = (stdout + d).slice(-65536)));
    child.stderr.on("data", (d) => (stderr = (stderr + d).slice(-65536)));
    const timer = setTimeout(() => {
      timedOut = true;
      stop();
    }, timeoutMs);
    child.on("close", (code) => {
      clearTimeout(timer);
      stop();
      ok({ code, timedOut, stdout, stderr });
    });
  });
}

const lastLine = (text) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .at(-1) ?? "";

/** 計る道具の置き場（--global。CI は root の /opt/forma-quality/npm/node_modules）の Playwright と axe-core を読む。置き場の外（プロダクトの依存など）の物は使わない。版が CI の固定と違えば止まる */
export function loadTools(globalRoot) {
  const root = resolve(globalRoot);
  const req = createRequire(join(root, "noop.js"));
  const inside = (name) => {
    const file = req.resolve(name);
    if (!file.startsWith(`${root}/`)) throw new Error(`${name.split("/")[0]} が計る道具の置き場にありません`);
    return file;
  };
  const pw = JSON.parse(readFileSync(inside("playwright/package.json"), "utf8")).version;
  if (pw !== PLAYWRIGHT_VERSION) throw new Error(`Playwright の版が違います（${pw}。決めた版は ${PLAYWRIGHT_VERSION}）`);
  const axe = JSON.parse(readFileSync(inside("axe-core/package.json"), "utf8")).version;
  if (axe !== AXE_VERSION) throw new Error(`axe-core の版が違います（${axe}。決めた版は ${AXE_VERSION}）`);
  return { chromium: req(inside("playwright")).chromium, axeSource: readFileSync(inside("axe-core/axe.min.js"), "utf8") };
}

/** 計るサーバー以外への通信を止めた新しい画面の組。画面の CSP で axe が止まらないようにする */
export async function newContext(browser, base, viewport) {
  const context = await browser.newContext({ viewport, locale: "ja-JP", timezoneId: "Asia/Tokyo", bypassCSP: true });
  await context.route("**/*", (route) => (isSameOrigin(route.request().url(), base) ? route.continue() : route.abort()));
  return context;
}

function freePort() {
  return new Promise((ok) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });
}

async function waitForHealth(base, ms = 120_000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.ok) return;
    } catch {
      // まだ起きていない
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("サーバーが起きませんでした（/api/health が答えない）");
}

async function installMeters(context) {
  await context.addInitScript((sel) => {
    const m = { shifts: [], lcp: 0, events: [], flash: [] };
    window.__qualityMeters = m;
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) m.shifts.push({ t: e.startTime, value: e.value, recent: e.hadRecentInput });
      }).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) m.lcp = Math.max(m.lcp, e.startTime);
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) m.events.push({ kind: "event", duration: e.duration, interactionId: e.interactionId ?? 0 });
      }).observe({ type: "event", buffered: true, durationThreshold: 16 });
      // 最初の操作は長さに関わらず記録される（16ms 未満でも「計れない」にしない）
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) m.events.push({ kind: "first-input", duration: e.duration, interactionId: e.interactionId ?? 0 });
      }).observe({ type: "first-input", buffered: true });
    } catch {
      // 計れない物は null になり、不合格になる
    }
    const live = new Map();
    let next = 1;
    const check = (el) => {
      if (!(el instanceof Element)) return;
      const on = el.isConnected && el.matches(sel);
      const id = live.get(el);
      if (on && id === undefined) {
        const n = next++;
        live.set(el, n);
        m.flash.push({ id: n, t: performance.now(), on: true });
      } else if (!on && id !== undefined) {
        live.delete(el);
        m.flash.push({ id, t: performance.now(), on: false });
      }
    };
    new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "attributes") check(r.target);
        for (const n of r.addedNodes) {
          if (!(n instanceof Element)) continue;
          check(n);
          n.querySelectorAll(sel).forEach(check);
        }
      }
      for (const el of [...live.keys()]) if (!el.isConnected) check(el);
    }).observe(document, { subtree: true, childList: true, attributes: true });
  }, LOADING_MARK_SELECTOR);
}

const EMPTY = { lcp: null, cls: null, inp: null, flash: null, a11y_violations: null };

async function measureScreen(browser, base, path, viewport, axeSource, tags) {
  const context = await newContext(browser, base, viewport);
  try {
    await installMeters(context);
    const page = await context.newPage();
    const res = await page.goto(`${base}${path}`, { waitUntil: "load", timeout: 60_000 });
    await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    await page.waitForTimeout(800);
    // LCP は押す前に読む（押すと LCP の記録は止まる）
    const lcp = await page.evaluate(() => window.__qualityMeters?.lcp || null);
    await page.addScriptTag({ content: axeSource });
    const axeVersion = await page.evaluate(() => window.axe?.version ?? null);
    if (axeVersion !== AXE_VERSION) throw new Error(`画面の axe の版が違います（${axeVersion}）`);
    const violations = await page.evaluate(async (values) => {
      const r = await window.axe.run(document, { runOnly: { type: "tag", values }, resultTypes: ["violations"] });
      return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }));
    }, tags);
    // 見出し（押しても画面が移らない物）を押して反応を計る
    const point = await page.evaluate((interactive) => {
      const el = [...document.querySelectorAll("main h1, main h2, h1, h2, main")].find((e) => !e.closest(interactive) && e.getBoundingClientRect().height > 0);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + Math.min(8, r.width / 2), y: r.top + r.height / 2 };
    }, INTERACTIVE_SELECTOR);
    if (point) await page.mouse.click(point.x, point.y);
    await page.waitForTimeout(500);
    const m = await page.evaluate(() => window.__qualityMeters ?? null);
    return {
      path,
      width: viewport.width,
      status: res?.status() ?? null,
      metrics: {
        lcp,
        cls: m ? clsFrom(m.shifts) : null,
        inp: m && point ? inpFrom(m.events) : null,
        flash: m ? countFlashes(m.flash) : null,
        a11y_violations: violations.reduce((a, v) => a + v.nodes, 0),
      },
      axe: violations,
    };
  } catch (error) {
    return { path, width: viewport.width, metrics: EMPTY, error: shortError(error) };
  } finally {
    await context.close();
  }
}

/** プロダクトが足した通しの動きのファイルの名前（読み込まない。名前だけ） */
export function productFlowFiles(root) {
  const dir = join(root, "tests/e2e");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".e2e.mjs"))
    .sort()
    .map((name) => `tests/e2e/${name}`);
}

const childFailure = (r) => (r.timedOut ? `時間の上限（${FLOW_TIMEOUT_MS / 1000}秒）を超えました` : shortError(lastLine(r.stderr) || `終わりの値 ${r.code}`));

/**
 * 通しの動きを1本ずつ子の process で動かす。合否は子の終わりの値だけで決める（子が書いた文字で合格にしない）。
 * ひな形の通しの動きの子は runner で、プロダクトの通しの動きの子は e2eUser（渡したとき）で動かす
 */
export async function runFlows({ root, globalRoot, base, files, child = join(TOOLS_ROOT, "scripts/quality/e2e-child.mjs"), e2eUser = null, e2eHome = null }) {
  const product = { cwd: root, user: e2eUser, home: e2eHome };
  const common = [child, "--root", root, "--global", globalRoot, "--base", base];
  const results = [];
  const record = (name, r) => {
    const ok = r.code === 0 && !r.timedOut;
    results.push(ok ? { name, ok } : { name, ok, message: childFailure(r) });
    process.stdout.write(`${ok ? "○" : "×"} 通しの動き：${name}\n`);
  };
  // ひな形の通しの動き：名前はこの process が読み込んだ flows.mjs から。子は tests/e2e を読まない
  for (let i = 0; i < templateFlows.length; i += 1) record(templateFlows[i].name, await runChild([...common, "--template", String(i)], { cwd: root }));
  // プロダクトの通しの動き：ファイルごとに子で一覧を出させ、1本ずつ子で動かす
  for (const file of files) {
    const listed = await runChild([...common, "--file", file, "--list"], product);
    let names = null;
    try {
      names = listed.code === 0 && !listed.timedOut ? JSON.parse(lastLine(listed.stdout)) : null;
    } catch {
      names = null;
    }
    if (!Array.isArray(names) || !names.every((n) => typeof n === "string")) {
      record(`${file} の一覧`, listed.code === 0 ? { ...listed, code: 1, stderr: "一覧を読めませんでした" } : listed);
      continue;
    }
    for (let i = 0; i < names.length; i += 1) record(`${file}：${names[i]}`, await runChild([...common, "--file", file, "--index", String(i)], product));
  }
  return results;
}

function parseArgs(argv) {
  const get = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
  const root = get("--root");
  const globalRoot = get("--global");
  const record = get("--record");
  const app = get("--app");
  const appUser = get("--app-user") ?? null;
  const e2eUser = get("--e2e-user") ?? null;
  const e2eHome = get("--e2e-home");
  if (!root || !globalRoot) throw new Error("使い方：run.mjs --root <道具の置き場> --global <計る道具の置き場の node_modules> [--app <組み立てた物>] [--app-user <利用者> --e2e-user <利用者> --e2e-home <置き場>] [--record <記録の JSON>]");
  if (!!appUser !== !!e2eUser || (e2eUser && !e2eHome)) throw new Error("--app-user・--e2e-user・--e2e-home は3つそろえて渡してください");
  return {
    root: resolve(root),
    app: resolve(app ?? root),
    globalRoot: resolve(globalRoot),
    record: record ? resolve(record) : null,
    appUser,
    e2eUser,
    e2eHome: e2eHome ? resolve(e2eHome) : null,
  };
}

export async function main(argv = process.argv.slice(2)) {
  // 1. 要る物を全て読み込む（この後、子を立てた後には何も読み込まない）
  const { root, app, globalRoot, record, appUser, e2eUser, e2eHome } = parseArgs(argv);
  const bar = JSON.parse(readFileSync(join(TOOLS_ROOT, "scripts/quality/bar.json"), "utf8"));
  const tags = bar.items.find((i) => i.metric === "a11y_violations")?.standard ?? [];
  const { chromium, axeSource } = loadTools(globalRoot);
  const screens = loadScreens();
  const files = productFlowFiles(root);
  const next = createRequire(join(app, "package.json")).resolve("next/dist/bin/next");
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const report = { bar_version: bar.version, e2e: [], screens: [] };
  let browser = await chromium.launch();

  // 2. サーバーを立てて計る（appUser を渡したときは、その利用者で動かす。置き場は組み立てた物）
  const serverArgs = [next, "start", "-H", "127.0.0.1", "-p", String(port)];
  const [serverCmd, serverArgv] = appUser ? asUser(appUser, app, serverArgs) : [process.execPath, serverArgs];
  const server = spawn(serverCmd, serverArgv, { cwd: app, env: appUser ? { PATH: "/usr/bin:/bin" } : childEnv(), detached: true, stdio: ["ignore", "inherit", "inherit"] });
  try {
    await waitForHealth(base);
    // サーバーを温める（初めての呼び出しの遅さを数に入れない）
    for (const path of screens) await fetch(`${base}${path}`, { redirect: "manual" }).catch(() => {});
    for (const path of screens) {
      for (const viewport of WIDTHS) {
        const row = await measureScreen(browser, base, path, viewport, axeSource, tags);
        report.screens.push(row);
        process.stdout.write(`  ${path}（幅 ${viewport.width}）${JSON.stringify(row.metrics)}${row.error ? ` ${row.error}` : ""}\n`);
      }
    }
    await browser.close();
    browser = null;
    // 3. 通しの動き（子の process）
    report.e2e = await runFlows({ root, globalRoot, base, files, e2eUser, e2eHome });
  } finally {
    await browser?.close();
    killGroup(server.pid);
    if (appUser) stopUser(appUser);
    if (e2eUser) stopUser(e2eUser);
  }

  // 4. メモリの中で判定する（記録のファイルは読まない）
  const verdict = judge(bar, report);
  for (const p of verdict.problems) process.stdout.write(`::error::${p}\n`);
  process.stdout.write(verdict.ok ? `品質の関所：合格（画面 ${report.screens.length}・通しの動き ${report.e2e.length}）\n` : `品質の関所：不合格（${verdict.problems.length} 件）\n`);
  if (record) {
    try {
      writeFileSync(record, `${JSON.stringify({ ...report, verdict }, null, 2)}\n`);
    } catch {
      // 記録だけなので、書けなくても判定は変えない
    }
  }
  return verdict.ok ? 0 : 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(
    (code) => process.exit(code),
    (error) => {
      process.stderr.write(`品質の関所の計測が止まりました：${shortError(error)}\n`);
      process.exit(1);
    },
  );
}
