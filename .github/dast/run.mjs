// 検証の住所への自動の外部の診断の台本（FORMA のひな形。.github/workflows/dast-staging.yml が動かす。ADR 0031・カード NEW-PENTEST-AUTO）。
// OWASP ZAP を Docker のイメージ（digest で固定）の中で動かし、この台本が API で操作する。合否はこの台本が ZAP の JSON の報告を読んで決める（ZAP の終わりの値は使わない）。
//   node run.mjs <check|baseline|full>（check は住所の形だけ確かめる）
// 環境変数：DAST_BASE_URL（FORMA が Environment に置いた検証の住所）・DAST_EXPECTED_HOST（FORMA が同じ Environment に置いた検証の住所のホストの写し。2つ目の壁：DAST_BASE_URL のホストと同じでなければ始めずに落とす）・DAST_BYPASS（Vercel の守りを越える自動の鍵。ZAP の要求のヘッダーにだけ入れる。出力・URL に出さない）・
//   DAST_ZAP_URL・DAST_ZAP_KEY（ZAP の API。この機械の中だけ）・DAST_OUT（結果を置く場所）・DAST_FP_FILES（誤検知の札のファイル。カンマ区切り）
// 決まり（FORMA の lib/domain/dast.ts と同じ。食い違わないことは FORMA の試験が同じ表で確かめる）：
//   * 診断するのは検証の住所（https・*.vercel.app・枝 staging の preview の形）の1つのホストだけ。1つでも合わなければ ZAP を始めずに落とす。範囲の外への要求は除外する
//   * 要求の数・時間に上限がある。届いたら ZAP を止め、その回は打ち切りとして不合格にする（黙って合格にしない）
//   * 報告から写すのは規則の番号・名前・危険度・件数・道（path）だけ。応答の中身・証拠の文・要求の本文・ヘッダーは写さない
//   * 誤検知の札は規則の番号・住所の道・理由・期限の4つ。全体を外す物は札として数えない。高・中が札の外に残れば不合格
// この台本はプロダクトのコードを読み込まない・動かさない。ZAP は検証の住所へ HTTP を送るだけ。
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const LIMITS = {
  baseline: { maxRequests: 1500, spiderMinutes: 5, jobMinutes: 10, requestsPerSecond: 5 },
  full: { maxRequests: 10000, spiderMinutes: 30, jobMinutes: 40, requestsPerSecond: 5 },
};
const STAGING_LABEL = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?-git-staging-[a-z0-9-]+$/;

/** 診断してよい住所か（形だけ。FORMA の記録との突き合わせは FORMA の側が、この台本が出す host の行で行う） */
export function targetCheck(text) {
  const fail = (reason) => ({ ok: false, reason });
  const value = (text ?? "").trim();
  if (!value) return fail("診断する住所が置かれていません");
  let url;
  try {
    url = new URL(value);
  } catch {
    return fail("診断する住所の形が違います");
  }
  if (url.protocol !== "https:") return fail("診断する住所は https だけです");
  if (url.username || url.password) return fail("診断する住所に利用者の名前や鍵は入れられません");
  if (url.port) return fail("診断する住所にポートは付けられません");
  if (url.pathname !== "/" || url.search || url.hash) return fail("診断する住所はホストだけです");
  const host = url.hostname.toLowerCase();
  if (!host.endsWith(".vercel.app")) return fail("診断できるのは Vercel の検証の住所（*.vercel.app）だけです");
  const label = host.slice(0, -".vercel.app".length);
  if (label.length > 63 || !STAGING_LABEL.test(label)) return fail("検証の住所（枝 staging の preview）の形ではありません");
  return { ok: true, host };
}

const DAY_MS = 86_400_000;
/** 有効な札だけ。規則の番号は数字、住所の道は / から始まる決まった道か /* で終わる前方一致（/* だけは不可）、理由は1〜200字、期限は今日以降 90 日以内 */
export function validFalsePositives(list, now) {
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    if (!raw || typeof raw !== "object") continue;
    if (typeof raw.pluginid !== "string" || !/^\d{1,8}$/.test(raw.pluginid)) continue;
    if (typeof raw.path !== "string" || !/^\/[A-Za-z0-9_.\-/%~]*\*?$/.test(raw.path) || raw.path === "/*") continue;
    if (raw.path.includes("*") && !raw.path.endsWith("/*")) continue;
    if (typeof raw.reason !== "string" || raw.reason.trim().length === 0 || raw.reason.length > 200) continue;
    if (typeof raw.expires !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw.expires)) continue;
    const end = Date.parse(`${raw.expires}T23:59:59Z`);
    if (!Number.isFinite(end) || end < now.getTime() || end - now.getTime() > 91 * DAY_MS) continue;
    out.push({ pluginid: raw.pluginid, path: raw.path, reason: raw.reason.trim(), expires: raw.expires });
  }
  return out;
}

const pathMatches = (pattern, path) => (pattern.endsWith("/*") ? path.startsWith(pattern.slice(0, -1)) : path === pattern);
const RISK_OF_CODE = { 3: "high", 2: "medium", 1: "low", 0: "info" };
const RISK_ORDER = { high: 3, medium: 2, low: 1, info: 0 };
const clean = (value, max) => (typeof value === "string" ? value : "").replace(/[\u0000-\u001f\u007f`]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export function pathOfUri(uri) {
  if (typeof uri !== "string") return null;
  try {
    const path = new URL(uri).pathname;
    return path.length > 200 ? `${path.slice(0, 199)}…` : path;
  } catch {
    return null;
  }
}

const UUID_SEG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const decodeSeg = (seg) => {
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
};

/**
 * 結果に残す道（summary.json・報告の文書）から、検証のデータの ID・メールが残らないように、区切りごとに数字だけ・UUID・メールの形（@ を含む）・長い16進を :id に置き換える。
 * 札との突き合わせは置き換える前の道で行う（札は決まった道・前方一致）
 */
export function maskedPath(path) {
  return path
    .split("/")
    .map((seg) => {
      const d = decodeSeg(seg);
      return /^\d+$/.test(d) || UUID_SEG.test(d) || d.includes("@") || /^[0-9a-f]{16,}$/i.test(d) ? ":id" : seg;
    })
    .join("/");
}

const hostOfSite = (name) => {
  try {
    return typeof name === "string" ? new URL(name).hostname.toLowerCase() : null;
  } catch {
    return null;
  }
};

/** ZAP の JSON の報告から、合否に要る物だけを写す（lib/domain/dast.ts の summarizeZapReport と同じ） */
export function summarizeZapReport(report, { mode, host, falsePositives = [] }) {
  const out = { mode, host, alerts: [], suppressed: 0, counts: { high: 0, medium: 0, low: 0, info: 0 }, blocking: 0, offTarget: false, readable: false };
  const sites = report && typeof report === "object" ? report.site : undefined;
  if (!Array.isArray(sites)) return out;
  out.readable = true;
  const merged = new Map();
  for (const s of sites) {
    if (!s || typeof s !== "object") continue;
    const siteHost = hostOfSite(s["@name"]);
    if (siteHost === null || siteHost !== host) out.offTarget = true;
    for (const a of Array.isArray(s.alerts) ? s.alerts : []) {
      if (!a || typeof a !== "object") continue;
      const pluginid = String(a.pluginid ?? "").trim();
      if (!/^\d{1,8}$/.test(pluginid)) continue;
      const risk = RISK_OF_CODE[String(a.riskcode ?? "").trim()];
      if (!risk) continue;
      const instances = Array.isArray(a.instances) ? a.instances : [];
      const paths = instances.map((i) => pathOfUri(i?.uri)).filter((p) => p !== null);
      const gross = Number.parseInt(String(a.count ?? ""), 10);
      const count = Math.max(Number.isFinite(gross) ? gross : 0, instances.length, 1);
      const external = risk === "high" || risk === "medium";
      const covered = external && paths.length > 0 && paths.length === instances.length && paths.every((p) => falsePositives.some((f) => f.pluginid === pluginid && pathMatches(f.path, p)));
      if (covered) {
        out.suppressed += count;
        continue;
      }
      const key = `${pluginid}:${risk}`;
      const prev = merged.get(key);
      if (prev) {
        prev.count += count;
        for (const p of paths.map(maskedPath)) if (prev.paths.length < 5 && !prev.paths.includes(p)) prev.paths.push(p);
      } else {
        merged.set(key, { pluginid, name: clean(a.name ?? a.alert, 100) || `規則 ${pluginid}`, risk, count, paths: [...new Set(paths.map(maskedPath))].slice(0, 5) });
      }
    }
  }
  out.alerts = [...merged.values()].sort((x, y) => RISK_ORDER[y.risk] - RISK_ORDER[x.risk] || Number(x.pluginid) - Number(y.pluginid));
  for (const a of out.alerts) out.counts[a.risk] += a.count;
  out.blocking = out.counts.high + out.counts.medium;
  return out;
}

/** 診断の合否。報告が読めない・範囲の外へ出た・打ち切った・札の外の高か中がある、のどれかなら不合格 */
export function verdict(summary, { capped }) {
  const reasons = [];
  if (!summary.readable) reasons.push("ZAP の報告が読めませんでした");
  if (summary.offTarget) reasons.push("ZAP が対象の住所の外を調べました");
  if (capped) reasons.push(`要求の数か時間が上限（${LIMITS[summary.mode].maxRequests} 件・${LIMITS[summary.mode].spiderMinutes} 分）に届き、打ち切りました`);
  if (summary.blocking > 0) reasons.push(`危険度が高か中の指摘が ${summary.blocking} 件あります`);
  return { result: reasons.length === 0 ? "passed" : "failed", reasons };
}

// ---------------------------------------------------------------- ZAP の API（この機械の中の 127.0.0.1 だけ）

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function zapClient(base, key, fetchImpl = fetch) {
  const call = async (path, params = {}) => {
    const url = new URL(path, base);
    for (const [k, v] of Object.entries({ ...params, apikey: key })) url.searchParams.set(k, String(v));
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(60_000) });
    const body = await res.text();
    if (!res.ok) throw new Error(`ZAP の API が ${res.status} を返しました（${path}）`);
    return body;
  };
  const json = async (path, params) => JSON.parse(await call(path, params));
  return { call, json };
}

/** 範囲・守りの鍵・量の設定（範囲は検証のホストの1つだけ。外への要求は除外する。守りの鍵は検証のホストへの要求にだけ付ける） */
export async function setupZap(zap, { host, bypass, mode }) {
  const escaped = host.replace(/\./g, "\\.");
  await zap.json("/JSON/context/action/newContext/", { contextName: "dast" });
  await zap.json("/JSON/context/action/includeInContext/", { contextName: "dast", regex: `^https://${escaped}/.*$` });
  await zap.json("/JSON/core/action/excludeFromProxy/", { regex: `^(?!https://${escaped}/).*$` });
  if (bypass) {
    // url：この規則が効く要求の住所（検証のホストだけ）。付けないと ZAP の全ての要求（外の住所への物も）に守りの鍵が付く
    await zap.json("/JSON/replacer/action/addRule/", { description: "vercel-bypass", enabled: "true", matchType: "REQ_HEADER", matchRegex: "false", matchString: "x-vercel-protection-bypass", replacement: bypass, initiators: "", url: `^https://${escaped}/.*$` });
  }
  // 量を絞る：同時 2 本・要求の間 400ms（1秒におよそ5件）。spider も間を空ける。1回の総数と時間は下の見張りで切る
  await zap.json("/JSON/spider/action/setOptionThreadCount/", { Integer: 2 });
  await zap.json("/JSON/spider/action/setOptionRequestWaitTime/", { Integer: 400 });
  await zap.json("/JSON/spider/action/setOptionMaxDuration/", { Integer: LIMITS[mode].spiderMinutes });
  await zap.json("/JSON/ascan/action/setOptionThreadPerHost/", { Integer: 2 });
  await zap.json("/JSON/ascan/action/setOptionDelayInMs/", { Integer: 400 });
  await zap.json("/JSON/ascan/action/setOptionMaxScanDurationInMins/", { Integer: LIMITS[mode].spiderMinutes });
  if (mode === "full") {
    // 外の住所へ要求を送る規則（OAST：外のサービスの待ち受けに呼び戻させる）は使わない。FORMA の決めた範囲は検証のホストだけ。
    // 呼び戻しの先をこの機械の中の物（Callbacks）にし、外の待ち受けを使う規則を切る。切れたと確かめられなければ落とす
    await zap.json("/JSON/oast/action/setActiveScanService/", { name: "Callbacks" });
    const now = await zap.json("/JSON/oast/view/getActiveScanService/");
    if (now.activeScanService !== "Callbacks") throw new Error("ZAP の OAST を外の待ち受けから切れませんでした");
    await zap.json("/JSON/ascan/action/disableScanners/", { ids: OAST_SCANNER_IDS.join(",") });
  }
}

// 外の待ち受けを使う能動の規則（ZAP の規則の番号。Log4Shell・Spring4Shell・SSRF・Text4Shell）
export const OAST_SCANNER_IDS = [40043, 40045, 40046, 40047];

/** 走っている調べを見張る。進み（0〜100）が 100 になるか、要求の数・時間が上限に届いたら返す。届いたら止めて capped を返す */
export async function watchScan(zap, { kind, scanId, mode, startedAt, pollMs = 3000, now = Date.now }) {
  const stop = kind === "spider" ? "/JSON/spider/action/stop/" : "/JSON/ascan/action/stop/";
  const status = kind === "spider" ? "/JSON/spider/view/status/" : "/JSON/ascan/view/status/";
  for (;;) {
    const s = Number((await zap.json(status, { scanId })).status);
    const messages = Number((await zap.json("/JSON/core/view/numberOfMessages/")).numberOfMessages);
    if (Number.isFinite(s) && s >= 100) return { capped: false, messages };
    const minutes = (now() - startedAt) / 60_000;
    if ((Number.isFinite(messages) && messages >= LIMITS[mode].maxRequests) || minutes >= LIMITS[mode].spiderMinutes) {
      await zap.json(stop, { scanId });
      return { capped: true, messages };
    }
    await sleep(pollMs);
  }
}

async function waitPassive(zap, pollMs = 3000, maxMs = 180_000) {
  const end = Date.now() + maxMs;
  while (Date.now() < end) {
    if (Number((await zap.json("/JSON/pscan/view/recordsToScan/")).recordsToScan) === 0) return;
    await sleep(pollMs);
  }
}

function fpFiles(env, now) {
  const files = (env.DAST_FP_FILES ?? "").split(",").map((f) => f.trim()).filter(Boolean);
  const all = [];
  for (const f of files) {
    try {
      all.push(...validFalsePositives(JSON.parse(readFileSync(f, "utf8")).rules ?? [], now));
    } catch {
      // 札のファイルが読めなければ札は無い物として数える（指摘を外す方へは倒さない）
    }
  }
  return all;
}

export async function run(mode, env = process.env) {
  // check：住所の形だけ確かめる（ZAP を始める前に落とすため。ワークフローが最初に呼ぶ）
  if (mode === "check") {
    const t = targetCheck(env.DAST_BASE_URL);
    if (!t.ok) console.error(`::error::${t.reason}`);
    else if (!env.DAST_EXPECTED_HOST || env.DAST_EXPECTED_HOST.trim().toLowerCase() !== t.host) {
      console.error("::error::診断する住所が、FORMA の記録した検証の住所の写し（DAST_EXPECTED_HOST）と違うか、写しがありません");
      return 1;
    }
    return t.ok ? 0 : 1;
  }
  if (!(mode in LIMITS)) throw new Error("使い方：node run.mjs <check|baseline|full>");
  const out = env.DAST_OUT ?? "dast-out";
  mkdirSync(out, { recursive: true });
  const summaryFile = env.GITHUB_STEP_SUMMARY;
  const note = (text) => summaryFile && appendFileSync(summaryFile, `${text}\n`);
  const target = targetCheck(env.DAST_BASE_URL);
  if (!target.ok) {
    note(`dast-${mode}：始めずに落としました。${target.reason}`);
    console.error(`::error::${target.reason}`);
    return 1;
  }
  const host = target.host;
  // 2つ目の壁：FORMA が置いた検証の住所のホストの写しと同じでなければ始めない（変数 E2E_BASE_URL だけが書き換えられても診断しない）
  if (!env.DAST_EXPECTED_HOST || env.DAST_EXPECTED_HOST.trim().toLowerCase() !== host) {
    note(`dast-${mode}：始めずに落としました。診断する住所が、FORMA の記録した検証の住所の写し（DAST_EXPECTED_HOST）と違うか、写しがありません`);
    console.error("::error::診断する住所が、FORMA の記録した検証の住所の写しと違うか、写しがありません");
    return 1;
  }
  // FORMA が読む印（FORMA の記録の検証の住所と照らす）。住所はホストだけで、鍵は含まない
  note(`dast-host: ${host}`);
  // 注記にも出す（FORMA はジョブの注記を読んで、診断した住所を記録した検証の住所と照らす。ジョブの要約は読めないため）
  console.log(`::notice title=dast-host::dast-host: ${host}`);
  const zap = zapClient(env.DAST_ZAP_URL ?? "http://127.0.0.1:8080", env.DAST_ZAP_KEY ?? "");
  for (let i = 0; ; i += 1) {
    try {
      await zap.json("/JSON/core/view/version/");
      break;
    } catch (error) {
      if (i >= 40) throw error;
      await sleep(3000);
    }
  }
  await setupZap(zap, { host, bypass: env.DAST_BYPASS, mode });
  const startedAt = Date.now();
  const base = `https://${host}/`;
  let capped = false;
  let messages = 0;
  const spider = await zap.json("/JSON/spider/action/scan/", { url: base, contextName: "dast", recurse: "true", subtreeOnly: "true" });
  const watched = await watchScan(zap, { kind: "spider", scanId: spider.scan, mode, startedAt });
  capped = watched.capped;
  messages = watched.messages;
  await waitPassive(zap);
  if (mode === "full" && !capped) {
    const ctx = await zap.json("/JSON/context/view/context/", { contextName: "dast" });
    const active = await zap.json("/JSON/ascan/action/scan/", { url: base, contextId: ctx.context.id, recurse: "true" });
    const w = await watchScan(zap, { kind: "ascan", scanId: active.scan, mode, startedAt: Date.now() });
    capped = w.capped;
    messages = w.messages;
  }
  const report = JSON.parse(await zap.call("/OTHER/core/other/jsonreport/"));
  // ZAP の生の報告（応答・証拠の文・要求・ヘッダーを含み、個人情報や鍵が混ざりうる）は置かない。置くのは、規則の番号・名前・危険度・件数・道だけの要約（summary.json）
  const summary = summarizeZapReport(report, { mode, host, falsePositives: fpFiles(env, new Date()) });
  const v = verdict(summary, { capped });
  writeFileSync(join(out, "summary.json"), JSON.stringify({ ...summary, requests: messages, capped, result: v.result, reasons: v.reasons }));
  note(`dast-${mode}：${v.result === "passed" ? "合格" : "不合格"}（要求 ${messages} 件・高 ${summary.counts.high}・中 ${summary.counts.medium}・低 ${summary.counts.low}・情報 ${summary.counts.info}・札で外した高/中 ${summary.suppressed}）`);
  for (const r of v.reasons) note(`- ${r}`);
  for (const a of summary.alerts.filter((x) => x.risk === "high" || x.risk === "medium")) note(`- [${a.risk}] ${a.pluginid} ${a.name} ${a.count} 件 ${a.paths.join(" ")}`);
  return v.result === "passed" ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run(process.argv[2]).then(
    (code) => process.exit(code),
    (error) => {
      console.error(`::error::${error instanceof Error ? error.message : "診断の台本が止まりました"}`);
      process.exit(1);
    },
  );
}
