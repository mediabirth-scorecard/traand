// 検証の住所での画面の通しテストの台本（FORMA のひな形。.github/workflows/e2e-staging.yml が動かす。関所2 の l2-g2・関所4 の l4-g1）。
// 確かめること：検証の住所で、ログイン → 人の招待 → 招待された人のログイン が、画面で動く。合否はこの台本が自分で確かめた値だけで決める。
// 招待の無いプロダクト（正本で「社内のドメインの人は初回ログインで自動で社員になる・招待の画面は無い」）は、FORMA が事業定義から決めて
//   Environment staging-e2e の変数 E2E_MODE に "auto-join" を置く（自社だけ。受託・変数が無いときは "invite"）。プロダクトは宣言に同じ "mode" を書き、
//   食い違えば落ちる（プロダクトは確かめ方を選べない）。auto-join では、既にいる社員も含め、別の社員がログインで入れる、を確かめる（招く人の操作は無い。下の形）
//   確かめた mode は記録と、ワークフローの印のジョブ（e2e-staging-mode-<mode>）に残る（FORMA の関所の証跡が読む）
//   node harness.mjs run --spec <tests/e2e-staging/invite.json> --playwright <Playwright の置き場> --browser-user <利用者> --home <その利用者の置き場>
// - この台本はプロダクトのコードを読み込まない・動かさない。プロダクトが書くのは「招待の画面の住所と押す物」の宣言（JSON）だけで、台本がデータとして読む
// - ブラウザ（検証の住所の画面のコードが動く所）は、sudo の無い別の利用者で動かし、この台本は CDP でつなぐ（秘密を持つこの process とは別の利用者）
// - パスワードは環境変数（GitHub の Environment staging-e2e の秘密）からだけ読み、Supabase のログインに送るだけ。ブラウザには、ログインした後の Cookie だけを入れる
// 宣言（tests/e2e-staging/invite.json）の形：
//   {
//     "reset":  { "path": "/members", "steps": [...] },          任意。招く人の画面で、前の回の招待・入った状態を外す
//     "invite": { "path": "/members", "steps": [...], "done": "$INVITEE_EMAIL" },   招く人の画面で招待し、done の文が出ること
//     "accept": { "path": "/", "steps": [...] },                 任意。招かれた人の画面で招待を受ける（検証ではメールを送らないので画面の中の知らせから。#1208）
//     "joined": { "path": "/members", "text": "$INVITER_EMAIL" } 招かれた人の画面で、入れたことを示す文
//   }
//   steps の1つは {"fill": 選ぶ物, "value": 文} か {"click": 選ぶ物} か {"select": 選ぶ物, "value": 文} か {"check": 選ぶ物}。選ぶ物は Playwright の選び方（role=・text=・css など）。
//   文の中の $INVITEE_EMAIL・$INVITER_EMAIL・$RUN_ID（この回だけの印）は台本が置き換える。
// 招待の無いプロダクトの宣言（auto-join。"mode" を書かなければ上の招待の形）：
//   {
//     "mode":  "auto-join",
//     "home":  { "path": "/", "text": "…" },        2人とも、招く人の操作なしにログインだけで入れ、中の画面に text が出る
//     "admin": { "path": "/admin", "text": "…" }    管理者の画面。管理者の印のある方（E2E_INVITER_EMAIL の人）は入れて text が出る。もう片方（E2E_INVITEE_EMAIL の人）は入れない
//   }
//   home・admin は確かめるだけ（steps は書かない）。text に $INVITEE_EMAIL などの置き換えは使えない（本人のメールのように誰の画面にも出る文で空振りさせない）。
//   管理者の印はプロダクトの正本の決め方で付く（台本もこの宣言も付けない）。
//   台本が確かめる順：①ログインの画面が開く ②ログインしていないと home に入れない（ログインの画面へ送られるか 401・403 で、home の文が出ない）
//   ③管理者の印のある方がログインして中の画面に入れる（admin の文は home に出ない：管理者の画面だけの文） ④もう片方の社員がログインだけで中の画面に入れる
//   ⑤管理者の印のある方は管理者の画面に入れる ⑥もう片方は管理者の画面に入れない（ログインの画面・403・404・別の画面へ送られる・text が出ない）。どこかが違えば落ちる
// 台本が確かめる順：①ログインの画面が開く ②招く人がログインして中の画面に入れる ③（reset）④招かれる人がログインして中の画面に入れ、joined の文が**まだ無い**
//   ⑤招く人が招待し、done の文が出る ⑥招かれた人の新しい画面で（accept の後に）joined の文が出る。どこかが違えば落ちる
import { spawn } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROLES = ["inviter", "invitee"];
// @supabase/ssr の Cookie の形（storageKey は sb-<ref>-auth-token、値は "base64-" と base64url の JSON、3180 字ごとに .0・.1 … に分ける）
export const CHUNK = 3180;
const MAX_STEPS = 20;

/** Supabase の住所から Cookie の名前 */
export function cookieName(supabaseUrl) {
  const host = new URL(supabaseUrl).hostname;
  const ref = host.split(".")[0];
  if (!/^[a-z0-9]{10,40}$/.test(ref) || !host.endsWith(".supabase.co")) throw new Error("E2E_SUPABASE_URL の形が違います");
  return `sb-${ref}-auth-token`;
}

/** ログインの返事（セッション）から、ブラウザに入れる Cookie の一覧 */
export function sessionCookies(session, supabaseUrl, baseUrl, now = Date.now()) {
  if (!session || typeof session.access_token !== "string" || typeof session.refresh_token !== "string") throw new Error("ログインの返事の形が違います");
  const expiresAt = typeof session.expires_at === "number" ? session.expires_at : Math.floor(now / 1000) + (Number(session.expires_in) || 3600);
  const value = `base64-${Buffer.from(JSON.stringify({ ...session, expires_at: expiresAt }), "utf8").toString("base64url")}`;
  const name = cookieName(supabaseUrl);
  const { hostname } = new URL(baseUrl);
  const parts = value.length <= CHUNK ? [[name, value]] : Array.from({ length: Math.ceil(value.length / CHUNK) }, (_, i) => [`${name}.${i}`, value.slice(i * CHUNK, (i + 1) * CHUNK)]);
  return parts.map(([n, v]) => ({ name: n, value: v, domain: hostname, path: "/", httpOnly: true, secure: true, sameSite: "Lax", expires: expiresAt + 3600 }));
}

/** 検証の住所の形（https の vercel.app だけ。末尾の / は外す） */
export function baseUrlOf(raw) {
  let url;
  try {
    url = new URL(String(raw ?? ""));
  } catch {
    throw new Error("検証の住所が読めません");
  }
  if (url.protocol !== "https:" || !/^[a-z0-9-]{1,63}\.vercel\.app$/.test(url.hostname) || url.pathname !== "/" || url.search || url.hash) throw new Error("検証の住所の形が違います（https://…vercel.app）");
  return url.origin;
}

// Vercel の守り（Deployment Protection）を越える自動の鍵（Protection Bypass for Automation。FORMA が Environment staging-e2e の秘密 E2E_VERCEL_BYPASS に置く）。
// 守りは外さない。鍵はブラウザの要求のヘッダーには入れない（プロダクトの画面のコードが、ほかの住所への要求やほかの住所への送り先を作れるため）。
// 代わりに、この台本が検証の住所（E2E_BASE_URL）にだけ1回、鍵のヘッダーを付けて要求し、Vercel に守りを越える Cookie を置かせる（x-vercel-set-bypass-cookie）。
// Cookie はその住所だけに付き、ブラウザはそれで検証の住所を開く。送り先は追わない（maxRedirects 0。ほかの住所へ鍵を送らない）。鍵が無ければ何もしない
export const BYPASS_HEADER = "x-vercel-protection-bypass";
export const BYPASS_COOKIE_HEADER = "x-vercel-set-bypass-cookie";

/** 鍵があるときだけ、Vercel の守りを越えるヘッダー。無ければ null */
export function bypassHeadersOf(secret) {
  if (typeof secret !== "string" || secret === "") return null;
  if (!/^[A-Za-z0-9]{32}$/.test(secret)) throw new Error("E2E_VERCEL_BYPASS の形が違います（FORMA が GitHub の Environment staging-e2e に置きます）");
  return { [BYPASS_HEADER]: secret, [BYPASS_COOKIE_HEADER]: "true" };
}

/**
 * ブラウザの入れ物（context）に、検証の住所だけの守りを越える Cookie を置く。鍵が無ければ何もしない（false）。
 * 要求はこの台本から検証の住所の / へ1回だけ（context.request は入れ物と Cookie を分け合う）。断られた・ほかの住所へ送られたら落とす（鍵の値は文に出さない）
 */
export async function primeBypass(context, base, secret) {
  const headers = bypassHeadersOf(secret);
  if (!headers) return false;
  // 通信の失敗・時間切れで Playwright が投げる文（Call log）には送ったヘッダー（鍵）が入るので、元のエラーは捨てる（cause にも入れない）
  let res;
  try {
    res = await context.request.get(`${base}/`, { headers, maxRedirects: 0, failOnStatusCode: false, timeout: 15_000 });
  } catch {
    throw new Error("Vercel の守りを越える鍵の要求が届きません（通信の失敗か時間切れ）。検証の住所と E2E_VERCEL_BYPASS を確かめてください");
  }
  const status = res.status();
  const location = res.headers()["location"];
  await res.dispose().catch(() => undefined);
  let away = false;
  if (location) {
    try {
      away = new URL(location, base).origin !== base;
    } catch {
      away = true;
    }
  }
  if (status === 401 || status === 403 || away) throw new Error(`Vercel の守りを越える鍵が効きません（${status}）。FORMA が置いた E2E_VERCEL_BYPASS を確かめてください`);
  return true;
}

/** ログインした状態で中の画面を開いた結果の判定（null なら良い） */
export function judgeSignedIn(finalUrl, status, base) {
  const url = new URL(finalUrl);
  if (url.origin !== base) return `検証の住所の外へ送られました（${url.origin}）`;
  if (url.pathname === "/login" || url.pathname.startsWith("/login/")) return "ログインの画面に送られました（ログインが通っていません）";
  if (status === 401) return "検証の住所が開けません（401。Vercel の守りかもしれません）";
  if (status >= 400 || status === 0) return `中の画面が開けません（${status}）`;
  return null;
}

const SEL = (v) => typeof v === "string" && v.length > 0 && v.length <= 300 && !/[\r\n]/.test(v);
const TEXT = (v) => typeof v === "string" && v.length > 0 && v.length <= 200 && !/[\r\n]/.test(v);
const PATH = (v) => typeof v === "string" && /^\/[A-Za-z0-9._~\-/%?=&]*$/.test(v) && !v.startsWith("//") && v.length <= 200;

function stepsOf(raw, where) {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > MAX_STEPS) throw new Error(`${where}.steps は ${MAX_STEPS} 個までの並びです`);
  return raw.map((s, i) => {
    const at = `${where}.steps[${i}]`;
    if (!s || typeof s !== "object" || Array.isArray(s)) throw new Error(`${at} の形が違います`);
    const keys = Object.keys(s).sort().join(",");
    if (keys === "fill,value" && SEL(s.fill) && TEXT(s.value)) return { kind: "fill", target: s.fill, value: s.value };
    if (keys === "select,value" && SEL(s.select) && TEXT(s.value)) return { kind: "select", target: s.select, value: s.value };
    if (keys === "click" && SEL(s.click)) return { kind: "click", target: s.click };
    if (keys === "check" && SEL(s.check)) return { kind: "check", target: s.check };
    throw new Error(`${at} は {fill,value}・{select,value}・{click}・{check} のどれかです`);
  });
}

function partOf(raw, name, required, extra) {
  if (raw === undefined && !required) return null;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error(`${name} がありません`);
  const allowed = new Set(["path", "steps", ...extra]);
  for (const k of Object.keys(raw)) if (!allowed.has(k)) throw new Error(`${name}.${k} は知らない項目です`);
  if (!PATH(raw.path)) throw new Error(`${name}.path は / で始まる検証の住所の中の道です`);
  for (const k of extra) if (!TEXT(raw[k])) throw new Error(`${name}.${k} は1行の文です`);
  return { path: raw.path, steps: stepsOf(raw.steps, name), ...Object.fromEntries(extra.map((k) => [k, raw[k]])) };
}

export const MODES = ["invite", "auto-join"];

/** 宣言（JSON）を読む。知らない項目・形の違いは断る（プロダクトのコードは動かさない） */
export function parseSpec(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("tests/e2e-staging/invite.json の形が違います");
  const mode = raw.mode ?? "invite";
  if (!MODES.includes(mode)) throw new Error(`mode は ${MODES.join("・")} のどれかです`);
  if (mode === "auto-join") {
    for (const k of Object.keys(raw)) if (!["mode", "home", "admin"].includes(k)) throw new Error(`${k} は知らない項目です（auto-join は home・admin だけ）`);
    const home = partOf(raw.home, "home", true, ["text"]);
    const admin = partOf(raw.admin, "admin", true, ["text"]);
    for (const [name, part] of [["home", home], ["admin", admin]]) {
      if (part.steps.length > 0) throw new Error(`${name} は確かめるだけです（steps は書きません）`);
      if (/\$(INVITEE_EMAIL|INVITER_EMAIL|RUN_ID)\b/.test(part.text)) throw new Error(`${name}.text に置き換え（$INVITEE_EMAIL など）は使えません（その画面だけに出る文を書きます）`);
    }
    if (admin.path.split("?")[0] === home.path.split("?")[0]) throw new Error("admin.path は home.path と別の画面です");
    return { mode, home, admin };
  }
  for (const k of Object.keys(raw)) if (!["mode", "reset", "invite", "accept", "joined"].includes(k)) throw new Error(`${k} は知らない項目です`);
  const invite = partOf(raw.invite, "invite", true, ["done"]);
  if (invite.steps.length === 0) throw new Error("invite.steps に招待の操作がありません");
  const joined = partOf(raw.joined, "joined", true, ["text"]);
  if (joined.steps.length > 0) throw new Error("joined は確かめるだけです（steps は accept に書きます）");
  return { mode, reset: partOf(raw.reset, "reset", false, []), invite, accept: partOf(raw.accept, "accept", false, []), joined };
}

/** FORMA が置いた確かめ方（E2E_MODE。無ければ招待の形）と、宣言の mode が同じか。違えば落とす（プロダクトは確かめ方を選べない） */
export function modeOf(envMode, spec) {
  const expected = envMode === undefined || envMode === "" ? "invite" : envMode;
  if (!MODES.includes(expected)) throw new Error("E2E_MODE の形が違います（FORMA が置き直します）");
  if (spec.mode !== expected) throw new Error(`宣言の mode（${spec.mode}）が、FORMA が事業定義から決めた確かめ方（${expected}）と違います`);
  return expected;
}

/** 文の中の $INVITEE_EMAIL・$INVITER_EMAIL・$RUN_ID を置き換える */
export function fillIn(text, vars) {
  return text.replace(/\$(INVITEE_EMAIL|INVITER_EMAIL|RUN_ID)\b/g, (_, k) => vars[k]);
}

/** Supabase のメールとパスワードのログイン（POST /auth/v1/token?grant_type=password）。返事の本文は失敗のときも出さない */
export async function passwordLogin(supabaseUrl, publishableKey, email, password, fetchImpl = fetch) {
  const res = await fetchImpl(`${new URL(supabaseUrl).origin}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: publishableKey, "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
    redirect: "manual",
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`試しの人がログインできません（${res.status}）。FORMA の「今あるプロダクトに直しを出す」で試しの人を置き直してください`);
  return await res.json();
}

/**
 * 通しの流れ（純粋でない部分を browser に分けた形。試験は作りもののブラウザで呼ぶ）。
 * browser.open(role, path) → { status, url, has(text), run(steps), close() }。role が null ならログインしていない画面
 */
export async function runFlow({ spec, browser, base, emails, runId }) {
  if (spec.mode === "auto-join") return runAutoJoin({ spec, browser, base, emails, runId });
  const vars = { INVITEE_EMAIL: emails.invitee, INVITER_EMAIL: emails.inviter, RUN_ID: runId };
  const passed = [];
  const say = (s) => passed.push(s);
  const fail = (m) => {
    throw Object.assign(new Error(m), { passed });
  };
  const steps = (list) => list.map((s) => ({ ...s, ...(s.value !== undefined ? { value: fillIn(s.value, vars) } : {}) }));
  const signedIn = async (role, path, who) => {
    const page = await browser.open(role, path);
    const problem = judgeSignedIn(page.url, page.status, base);
    if (problem) {
      await page.close();
      fail(`${who}：${problem}`);
    }
    return page;
  };
  // ① ログインの画面
  {
    const page = await browser.open(null, "/login");
    const ok = page.status > 0 && page.status < 400 && new URL(page.url).pathname === "/login";
    await page.close();
    if (!ok) fail(`ログインの画面が開けません（${page.status}）`);
    say("ログインの画面が開く");
  }
  // ② 招く人
  const inviter = await signedIn("inviter", spec.reset?.path ?? spec.invite.path, "招く人");
  say("招く人がログインして中の画面に入れる");
  // ③ 前の回の状態を外す
  if (spec.reset) {
    await inviter.run(steps(spec.reset.steps));
    say("前の回の招待を外す");
  }
  // ④ 招かれる人：入れていることと、まだ入っていないこと
  {
    const page = await signedIn("invitee", spec.joined.path, "招かれる人");
    const already = await page.has(fillIn(spec.joined.text, vars));
    await page.close();
    if (already) fail("招待の前から、招かれる人の画面に入った印の文があります（reset で前の回の状態を外してください）");
    say("招かれる人がログインでき、まだ入っていない");
  }
  // ⑤ 招待
  await inviter.goto(spec.invite.path);
  await inviter.run(steps(spec.invite.steps));
  if (!(await inviter.has(fillIn(spec.invite.done, vars)))) fail("招待の後に、招く人の画面に done の文が出ません");
  await inviter.close();
  say("人を招待する");
  // ⑥ 招かれた人の新しい画面
  {
    const page = await signedIn("invitee", spec.accept?.path ?? spec.joined.path, "招かれた人");
    say("招かれた人がログインする");
    if (spec.accept) {
      await page.run(steps(spec.accept.steps));
      say("招かれた人が招待を受ける");
    }
    await page.goto(spec.joined.path);
    const problem = judgeSignedIn(page.url, page.status, base);
    const joined = !problem && (await page.has(fillIn(spec.joined.text, vars)));
    await page.close();
    if (!joined) fail(`招かれた人の画面に、入った印の文が出ません${problem ? `（${problem}）` : ""}`);
    say("招かれた人が入れる");
  }
  return passed;
}

/** 招待の無いプロダクトの流れ（auto-join）。招く人の操作は無く、既にいる社員も含め別の社員がログインで入れ、管理者の画面は印のある方だけが入れる */
export async function runAutoJoin({ spec, browser, base, emails }) {
  const passed = [];
  const say = (s) => passed.push(s);
  const fail = (m) => {
    throw Object.assign(new Error(m), { passed });
  };
  // 文は置き換えない（parseSpec が置き換えを断る）。本人のメールを文にして空振りさせない
  const lower = (t) => t.toLowerCase();
  for (const [name, text] of [["home", spec.home.text], ["admin", spec.admin.text]]) {
    if (Object.values(emails).some((e) => lower(text).includes(lower(e)) || lower(e).includes(lower(text)))) fail(`${name}.text に試しの人のメールを書けません（その画面だけに出る文を書きます）`);
  }
  // ① ログインの画面
  {
    const page = await browser.open(null, "/login");
    const ok = page.status > 0 && page.status < 400 && new URL(page.url).pathname === "/login";
    await page.close();
    if (!ok) fail(`ログインの画面が開けません（${page.status}）`);
    say("ログインの画面が開く");
  }
  // ② ログインしていないと中の画面に入れない（公開の画面を home にして空振りさせない）
  {
    const page = await browser.open(null, spec.home.path);
    const url = new URL(page.url);
    const toLogin = url.origin === base && (url.pathname === "/login" || url.pathname.startsWith("/login/"));
    const refused = page.status === 401 || page.status === 403;
    const shown = await page.has(spec.home.text);
    await page.close();
    if (url.origin !== base) fail(`ログインしていない人：検証の住所の外へ送られました（${url.origin}）`);
    if (shown || !(toLogin || refused)) fail("ログインしていない人が中の画面（home）を見られます（ログインの画面へ送られるか、401・403 で断ってください）");
    say("ログインしていないと中の画面に入れない");
  }
  // ③④ 2人とも、ログインだけで中の画面に入れる（招く人の操作なし）。admin の文は home に出ない
  for (const [role, who] of [["inviter", "管理者の印のある方"], ["invitee", "もう片方の社員"]]) {
    const page = await browser.open(role, spec.home.path);
    const problem = judgeSignedIn(page.url, page.status, base);
    const inside = !problem && (await page.has(spec.home.text));
    const adminTextAtHome = inside && role === "inviter" && (await page.has(spec.admin.text));
    await page.close();
    if (problem) fail(`${who}：${problem}`);
    if (!inside) fail(`${who}：ログインだけで中の画面に入れません（home の文が出ません。社員として入っていません）`);
    if (adminTextAtHome) fail("admin の文が home にも出ます（管理者の画面だけに出る文を書きます）");
    say(role === "inviter" ? "管理者の印のある方がログインして中の画面に入れる" : "既にいる社員も含め、別の社員がログインで（招待なしに）中の画面に入れる");
  }
  const adminPath = spec.admin.path.split("?")[0];
  // ⑤ 管理者の画面：印のある方は入れる
  {
    const page = await browser.open("inviter", spec.admin.path);
    const problem = judgeSignedIn(page.url, page.status, base);
    const atAdmin = !problem && new URL(page.url).pathname === adminPath;
    const shown = atAdmin && (await page.has(spec.admin.text));
    await page.close();
    if (!shown) fail(`管理者の印のある方が管理者の画面に入れません${problem ? `（${problem}）` : atAdmin ? "（admin の文が出ません）" : "（別の画面へ送られました）"}`);
    say("管理者の印のある方は管理者の画面に入れる");
  }
  // ⑥ 管理者の画面：もう片方は入れない（ログインの画面・403・404・別の画面へ送られる・文が出ない、のどれか。壊れた画面 5xx は落とす）
  {
    const page = await browser.open("invitee", spec.admin.path);
    const status = page.status;
    const url = new URL(page.url);
    const outside = url.origin !== base;
    const admitted = !outside && status > 0 && status < 400 && url.pathname === adminPath && (await page.has(spec.admin.text));
    await page.close();
    if (outside) fail(`もう片方の社員：検証の住所の外へ送られました（${url.origin}）`);
    if (status === 0 || status >= 500) fail(`もう片方の社員：管理者の画面が壊れています（${status}）`);
    if (admitted) fail("管理者の印の無い社員が、管理者の画面に入れます");
    say("管理者の印の無い社員は管理者の画面に入れない");
  }
  return passed;
}

function need(name) {
  const v = process.env[name];
  if (!v) throw new Error(`${name} がありません（FORMA が GitHub の Environment staging-e2e に置きます）`);
  return v;
}
const arg = (argv, name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};

// ブラウザを別の利用者で起こし、CDP でつなぐ（この process のメモリ・秘密には届かない）
async function startBrowser(pw, user, home) {
  if (!/^[a-z][a-z0-9-]{1,30}$/.test(user)) throw new Error("ブラウザの利用者の名前の形が違います");
  const port = 9300 + Math.floor(Math.random() * 500);
  const child = spawn("sudo", ["-n", "-u", user, "env", "-i", `HOME=${home}`, pw.chromium.executablePath(), "--headless=new", "--no-sandbox", "--no-first-run", "--disable-gpu",
    `--remote-debugging-address=127.0.0.1`, `--remote-debugging-port=${port}`, `--user-data-dir=${join(home, "profile")}`, "about:blank"], { stdio: "ignore" });
  for (let i = 0; i < 60; i += 1) {
    try {
      return { child, browser: await pw.chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 2000 }) };
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  child.kill();
  throw new Error("ブラウザが起きません");
}

function realBrowser(browser, base, cookies, bypass) {
  return {
    async open(role, path) {
      const context = await browser.newContext({ baseURL: base });
      await primeBypass(context, base, bypass);
      if (role) await context.addCookies(cookies[role]);
      const page = await context.newPage();
      let res = await page.goto(`${base}${path}`, { waitUntil: "load" });
      const view = {
        get url() {
          return page.url();
        },
        get status() {
          return res?.status() ?? 0;
        },
        async goto(p) {
          res = await page.goto(`${base}${p}`, { waitUntil: "load" });
        },
        async has(text) {
          try {
            await page.getByText(text, { exact: false }).first().waitFor({ state: "visible", timeout: 10_000 });
            return true;
          } catch {
            return false;
          }
        },
        async run(list) {
          for (const s of list) {
            const loc = page.locator(s.target).first();
            if (s.kind === "fill") await loc.fill(s.value, { timeout: 15_000 });
            else if (s.kind === "select") await loc.selectOption(s.value, { timeout: 15_000 });
            else if (s.kind === "check") await loc.check({ timeout: 15_000 });
            else await loc.click({ timeout: 15_000 });
            await page.waitForLoadState("load");
          }
        },
        async close() {
          await context.close();
        },
      };
      return view;
    },
  };
}

async function runCommand(argv) {
  const base = baseUrlOf(need("E2E_BASE_URL"));
  const supabaseUrl = need("E2E_SUPABASE_URL");
  const key = need("E2E_PUBLISHABLE_KEY");
  const spec = parseSpec(JSON.parse(readFileSync(resolve(arg(argv, "--spec") ?? ""), "utf8")));
  // 確かめ方は FORMA が決める（E2E_MODE）。宣言と違えば、ログインの前に落とす
  const mode = modeOf(process.env.E2E_MODE, spec);
  process.stdout.write(`確かめ方：${mode}\n`);
  const pw = createRequire(join(resolve(arg(argv, "--playwright") ?? ""), "noop.js"))("playwright");
  const emails = {};
  const cookies = {};
  for (const role of ROLES) {
    const upper = role.toUpperCase();
    emails[role] = need(`E2E_${upper}_EMAIL`);
    const session = await passwordLogin(supabaseUrl, key, emails[role], need(`E2E_${upper}_PASSWORD`));
    cookies[role] = sessionCookies(session, supabaseUrl, base);
  }
  // パスワードはここから先で使わない
  delete process.env.E2E_INVITER_PASSWORD;
  delete process.env.E2E_INVITEE_PASSWORD;
  // Vercel の守りを越える鍵（任意。無ければ守りの無い検証の住所として開く）。形をここで確かめ、環境変数からは消す
  const bypass = process.env.E2E_VERCEL_BYPASS ?? "";
  bypassHeadersOf(bypass);
  delete process.env.E2E_VERCEL_BYPASS;
  const { child, browser } = await startBrowser(pw, arg(argv, "--browser-user") ?? "", resolve(arg(argv, "--home") ?? ""));
  let passed = [];
  try {
    passed = await runFlow({ spec, browser: realBrowser(browser, base, cookies, bypass), base, emails, runId: `e2e${Date.now().toString(36)}` });
  } catch (error) {
    passed = error?.passed ?? [];
    throw error;
  } finally {
    await browser.close().catch(() => undefined);
    child.kill();
    for (const s of passed) process.stdout.write(`合格：${s}\n`);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `確かめ方：${mode}\n${passed.map((s) => `- ${s}`).join("\n")}\n`);
  }
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd !== "run") {
    process.stderr.write("使い方：node harness.mjs run\n");
    process.exit(2);
  }
  runCommand(rest).then(
    (code) => process.exit(code),
    (error) => {
      process.stdout.write(`::error::検証の住所の通しテスト：${String(error?.message ?? error).replace(/[\r\n]+/g, " ")}\n`);
      process.exit(1);
    },
  );
}
