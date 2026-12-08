// 関所の自動の検査の台本（FORMA のひな形。.github/workflows/gate.yml が動かす。FORMA の #1223 が main の先頭の版のジョブの結果を関所の証跡にする）。
// この台本はプロダクトのコードを読み込まない（node の組み込みだけ）。CI では、プロダクトのコードが動く前に root の置き場へ写した物を、root の置き場の node で動かす。
// 使い方：
//   node checks.mjs plan                    試験の組（walls・idor・permissions・db）のファイルと、組み立てに入れる見張りの値の名前を GITHUB_OUTPUT に書く
//   node checks.mjs security-todo           SECURITY-TODO の印（SECURITY-TODO: か SECURITY-TODO(…)）が0件であること
//   node checks.mjs catalog-sql             DB の壁の目録を JSON で返す SQL を出す（psql に渡す）
//   node checks.mjs catalog <目録.json>      壁の目録の決まり（RLS・anon と public に何も渡さない・ログインした人は読むだけ・覗き窓の守り）
//   node checks.mjs test-report <結果.json> <ファイル…>   vitest の JSON の結果で、その組の試験が全て通り、飛ばした物が無いこと
//   node checks.mjs semgrep <結果.json>      semgrep の --json の結果で、根の forma/ の下を除いた指摘が0件であること
//   node checks.mjs app --base <URL> --app <組み立てた物の写し> --canary <見張りの値> --public <public-routes.json>
//                                           ログインなし（login）・試験用の住所（test-routes）・画面のコードの鍵（client-secrets）を確かめ、
//                                           login・test_routes・client_secrets の結果（success か failure）を GITHUB_OUTPUT に書く
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// ---- 試験の組（プロダクトの試験の名前の決まり） ----
// walls：壁の試験（ファイルの名前に wall か rls）・idor：別の利用者の ID の試験（idor）・permissions：権限表どおりの試験（permission）。
// どれも tests/ の下の *.test.ts（.tsx・.mts・.js・.mjs も）。組のファイルが無ければ、idor・permissions のジョブは飛ばし、walls のジョブは落とす
// （どちらも FORMA は機械の不合格にする。壁の試験が0件のまま walls を合格にしない：FORMA のカード WALLS-TRUTH-1）
export const TEST_SETS = {
  walls: /(^|[/._-])(wall|walls|rls)([/._-]|$)/i,
  idor: /(^|[/._-])idor([/._-]|$)/i,
  permissions: /(^|[/._-])permissions?([/._-]|$)/i,
};
const TEST_FILE = /^tests\/[A-Za-z0-9._/-]+\.test\.(ts|tsx|mts|js|mjs)$/;

// forma-gate-db-set: 1
// db：本物の DB で確かめる試験（tests/helpers/wall-as-user.ts の hasWallDb を使うファイル）のうち、上の名前の組に入らない物（業務ルールの DB の試験など）。
// PR の検査（npm test）には DB が無いので describe.skipIf(!hasWallDb) で飛ぶ。ここで本物の DB に当てて走らせ、飛ばしが1件でもあれば落とす（walls のジョブが見る）。
// FORMA は、この印がある版の gate だけ、そのファイルの describe.skipIf(!hasWallDb) の試験を約束の証拠に数える（FORMA のカード SKIPIF-WALLDB-EVIDENCE）
const USES_WALL_DB = /\bhasWallDb\b/;

/** 試験のファイルの一覧から、組ごとのファイル（並べた物）。textOf（場所 → 中身。読めなければ null）を渡すと db の組も作る */
export function planSets(paths, textOf = () => null) {
  const out = { walls: [], idor: [], permissions: [], db: [] };
  for (const path of [...paths].sort()) {
    if (!TEST_FILE.test(path) || path.startsWith("tests/e2e/")) continue;
    const name = path.slice("tests/".length);
    let named = false;
    for (const [set, re] of Object.entries(TEST_SETS)) {
      if (re.test(name)) {
        out[set].push(path);
        named = true;
      }
    }
    if (!named && USES_WALL_DB.test(textOf(path) ?? "")) out.db.push(path);
  }
  return out;
}

// ---- 組み立てに入れる見張りの値（client-secrets） ----
// サーバーだけが読む秘密の設定の名前（コードの process.env.<名前> から集める）。組み立てと動かすときに見張りの値を入れ、
// 画面に届く物（.next/static・public/・返事）に見張りの値が出たら落ちる
const SECRET_NAME = /(SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE|CREDENTIAL|_KEY$|_DSN$)/;
const NOT_SECRET = new Set(["SUPABASE_PUBLISHABLE_KEY", "NODE_ENV"]);
export const ALWAYS_CANARY = ["DATABASE_URL", "SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"];

/** コードの中身から、見張りの値を入れる設定の名前（DATABASE_URL などいつもの物を含む。並べた物） */
export function canaryNames(texts) {
  const names = new Set(ALWAYS_CANARY);
  for (const text of texts) {
    for (const m of text.matchAll(/process\.env(?:\.([A-Z][A-Z0-9_]{1,63})|\[\s*["'`]([A-Z][A-Z0-9_]{1,63})["'`]\s*\])/g)) {
      const name = m[1] ?? m[2];
      if (name.startsWith("NEXT_PUBLIC_") || name.startsWith("GITHUB_") || name.startsWith("RUNNER_") || NOT_SECRET.has(name)) continue;
      if (SECRET_NAME.test(name)) names.add(name);
    }
  }
  return [...names].sort();
}

/** 見張りの値を入れた設定（DATABASE_URL は postgres の形にする） */
export function canaryEnv(names, canary) {
  return Object.fromEntries(names.map((n) => [n, n === "DATABASE_URL" ? `postgres://forma:${canary}@127.0.0.1:1/none` : canary]));
}

// ---- SECURITY-TODO ----
const TODO_MARK = /SECURITY-TODO\s*[:：(（]/;

/** 印のある行（ファイル・行）。この台本と gate.yml は数えない */
export function findSecurityTodos(files) {
  const out = [];
  for (const { path, text } of files) {
    if (path.startsWith(".github/gate/") || path === ".github/workflows/gate.yml") continue;
    text.split("\n").forEach((line, i) => {
      if (TODO_MARK.test(line)) out.push({ path, line: i + 1 });
    });
  }
  return out;
}

// ---- DB の壁の目録 ----
// Supabase と PostgreSQL が持つ置き場は見ない（プロダクトの表は app に置く。ほかに作った置き場も見る）
const SYSTEM_SCHEMAS = [
  "information_schema", "auth", "storage", "realtime", "_realtime", "extensions", "graphql", "graphql_public", "pgsodium", "pgsodium_masks",
  "vault", "supabase_functions", "supabase_migrations", "net", "cron", "pgbouncer", "_analytics", "pgmq", "forma_auth",
];

/** 壁の目録を1つの JSON で返す SQL（読むだけ）。目録と関数は pg_catalog. つきで呼ぶ（search_path を変えて public に同じ名前の物を置いても偽れない。psql も search_path=pg_catalog で動かす） */
export function catalogSql() {
  const list = SYSTEM_SCHEMAS.map((s) => `'${s}'`).join(", ");
  return `with rels as (
  select n.nspname as schema, c.relname as name, c.oid, c.relkind, c.relrowsecurity as rls, coalesce(c.reloptions, '{}') as options
  from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where c.relkind in ('r', 'p', 'v', 'm', 'f') and n.nspname !~ '^pg_' and n.nspname not in (${list})
    and not exists (select 1 from pg_catalog.pg_depend d where d.classid = 'pg_catalog.pg_class'::pg_catalog.regclass and d.objid = c.oid and d.deptype = 'e')
)
select pg_catalog.json_build_object(
  'relations', coalesce((select pg_catalog.json_agg(pg_catalog.json_build_object(
    'schema', schema, 'name', name, 'kind', relkind::text, 'rls', rls,
    'securityInvoker', exists (select 1 from pg_catalog.unnest(options) o where pg_catalog.lower(o) in ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')),
    'anon', pg_catalog.has_any_column_privilege('anon', oid, 'SELECT,INSERT,UPDATE,REFERENCES') or pg_catalog.has_table_privilege('anon', oid, 'DELETE,TRUNCATE,TRIGGER'),
    'authenticatedRead', pg_catalog.has_any_column_privilege('authenticated', oid, 'SELECT'),
    'authenticatedWrite', pg_catalog.has_any_column_privilege('authenticated', oid, 'INSERT,UPDATE') or pg_catalog.has_table_privilege('authenticated', oid, 'DELETE,TRUNCATE')
  ) order by schema, name) from rels), '[]'::json),
  'policies', coalesce((select pg_catalog.json_agg(pg_catalog.json_build_object('schema', schemaname, 'table', tablename, 'name', policyname, 'roles', roles) order by schemaname, tablename, policyname)
    from pg_catalog.pg_policies where schemaname !~ '^pg_' and schemaname not in (${list})), '[]'::json)
)::text;`;
}

/** 目録の決まりに合わない所（文の一覧。空なら合格） */
export function catalogProblems(catalog) {
  const out = [];
  if (!catalog || !Array.isArray(catalog.relations) || !Array.isArray(catalog.policies)) return ["DB の壁の目録が読めません"];
  const tables = catalog.relations.filter((r) => r.kind === "r" || r.kind === "p");
  if (tables.length === 0) out.push("プロダクトの表が1つもありません（マイグレーションが当たっていません）");
  for (const r of catalog.relations) {
    const id = `${r.schema}.${r.name}`;
    if ((r.kind === "r" || r.kind === "p") && !r.rls) out.push(`${id}：RLS が有効ではありません`);
    if (r.anon) out.push(`${id}：ログインしていない人（anon・public）に権限を渡しています`);
    if (r.authenticatedWrite) out.push(`${id}：ログインした人（authenticated）に書く権限を渡しています（書くのはサーバーの窓口だけ）`);
    if (r.kind === "v" && r.authenticatedRead && !r.securityInvoker) out.push(`${id}：ログインした人が読める覗き窓（view）が security_invoker ではありません（RLS を飛ばして読めます）`);
    if ((r.kind === "m" || r.kind === "f") && r.authenticatedRead) out.push(`${id}：ログインした人が、RLS の効かない物（${r.kind === "m" ? "materialized view" : "外の表"}）を読めます`);
  }
  for (const p of catalog.policies) {
    const roles = Array.isArray(p.roles) ? p.roles : String(p.roles ?? "").replace(/[{}]/g, "").split(",");
    if (roles.some((role) => role === "public" || role === "anon")) out.push(`${p.schema}.${p.table} の ${p.name}：ログインしていない人（anon・public）に向けた読む決まりです`);
  }
  return out;
}

// ---- vitest の結果 ----
/** その組の試験の結果が合格か（文の一覧。空なら合格）。files は根からの住所 */
export function testReportProblems(report, files, root) {
  if (!report || typeof report !== "object" || !Array.isArray(report.testResults)) return ["試験の結果（JSON）が読めません"];
  const out = [];
  if (report.success !== true) out.push("試験が合格していません");
  if (!(report.numPassedTests > 0)) out.push("合格した試験が1つもありません");
  if (report.numFailedTests > 0) out.push(`落ちた試験が ${report.numFailedTests} 件あります`);
  if (report.numPendingTests > 0 || report.numTodoTests > 0) out.push(`飛ばした・未完の試験が ${(report.numPendingTests ?? 0) + (report.numTodoTests ?? 0)} 件あります（skip・todo を使わない）`);
  const seen = new Map(report.testResults.map((t) => [relative(root, String(t.name ?? "")).split("\\").join("/"), t]));
  for (const file of files) {
    const t = seen.get(file);
    if (!t) out.push(`${file}：試験が動いていません`);
    else if (t.status !== "passed") out.push(`${file}：合格していません（${t.status}）`);
    else if (!Array.isArray(t.assertionResults) || !t.assertionResults.some((a) => a.status === "passed")) out.push(`${file}：合格した試験がありません`);
    else if (t.assertionResults.some((a) => a.status !== "passed")) out.push(`${file}：飛ばした・未完の試験があります`);
  }
  return out;
}

// ---- 画面と窓口の一覧（組み立てた物の .next/app-path-routes-manifest.json） ----
/** 住所の一覧：kind は page（画面）か route（窓口・Route Handler） */
export function routesFromManifest(manifest) {
  const out = [];
  for (const [key, path] of Object.entries(manifest ?? {})) {
    if (typeof path !== "string" || !path.startsWith("/")) continue;
    if (key.endsWith("/page")) out.push({ path, kind: "page" });
    else if (key.endsWith("/route")) out.push({ path, kind: "route" });
  }
  return out.sort((a, b) => (a.path === b.path ? a.kind.localeCompare(b.kind) : a.path < b.path ? -1 : 1));
}

/** 公開の住所の決まり（"/legal/*" は /legal/ の下、"/icon*" は /icon で始まる物、ほかはちょうど同じ） */
export function isPublic(path, patterns) {
  return patterns.some((p) => (p.endsWith("/*") ? path.startsWith(p.slice(0, -1)) || path === p.slice(0, -2) : p.endsWith("*") ? path.startsWith(p.slice(0, -1)) : path === p));
}

const SAMPLE_ID = "00000000-0000-4000-8000-000000000000";
/** 動く所（[id]・[...slug]・[[...slug]]）に試しの値を入れた住所。入れられない形（傍受の住所）は null */
export function concretePath(path) {
  if (path.includes("(.")) return null;
  return path
    .replace(/\/\[\[\.\.\.[^\]]+\]\]/g, "/x")
    .replace(/\[\.\.\.[^\]]+\]/g, "x")
    .replace(/\[[^\]]+\]/g, SAMPLE_ID);
}

/** ログインしていない人の返事の判定（null なら良い）。画面は /login へ送るか 4xx、窓口は 4xx か /login へ送る。2xx・ほかへの送り・5xx は落とす */
export function judgeUnauthenticated(kind, status, location, base) {
  if (status >= 400 && status < 500) return null;
  if (status >= 300 && status < 400) {
    let to = null;
    try {
      to = location ? new URL(location, base) : null;
    } catch {
      to = null;
    }
    if (to && to.origin === new URL(base).origin && to.pathname === "/login") return null;
    return `ログインの画面ではない所へ送っています（${status} → ${location ?? "なし"}）`;
  }
  if (status >= 500) return `ログインの確かめの前に失敗しています（${status}）`;
  return kind === "page" ? `ログインしていなくても画面が開きます（${status}）` : `ログインしていなくても窓口が答えます（${status}）`;
}

// ---- 試験用の住所（test-routes） ----
const TEST_SEGMENT = /^_{0,2}(test|tests|testing|e2e|debug|dev|seed|seeds|mock|mocks|fixture|fixtures|playground|sandbox|stub|stubs)$/i;
export const TEST_PROBES = ["/api/test", "/api/e2e", "/api/debug", "/api/seed", "/api/__test", "/test", "/debug", "/__test", "/e2e", "/api/dev/login", "/api/test/login"];

/** 組み立てた物に試験用の住所があるか（画面・窓口と、書き換え・送り先の設定） */
export function testRouteProblems(routes, routesManifest) {
  const out = [];
  // 動く所（[id] など）は名前で数えない
  const hit = (path) => path.split("/").some((seg) => !seg.startsWith("[") && !seg.startsWith(":") && TEST_SEGMENT.test(seg));
  for (const r of routes) if (hit(r.path)) out.push(`${r.path}：試験用の住所が本番の組み立てに入っています（${r.kind === "page" ? "画面" : "窓口"}）`);
  const rules = [];
  const rw = routesManifest?.rewrites;
  if (Array.isArray(rw)) rules.push(...rw);
  else if (rw && typeof rw === "object") for (const k of ["beforeFiles", "afterFiles", "fallback"]) if (Array.isArray(rw[k])) rules.push(...rw[k]);
  if (Array.isArray(routesManifest?.redirects)) rules.push(...routesManifest.redirects.filter((r) => !r.internal));
  for (const r of rules) {
    for (const where of [r.source, r.destination]) {
      if (typeof where === "string" && where.startsWith("/") && hit(where.split("?")[0])) out.push(`${where}：試験用の住所への書き換え・送りの設定があります`);
    }
  }
  return [...new Set(out)];
}

// ---- 画面に届く物の鍵（client-secrets） ----
const SECRET_PATTERNS = [
  ["秘密の鍵（PEM）", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["Supabase の秘密の鍵", /\bsb_secret_[A-Za-z0-9_-]{10,}/],
  ["GitHub の鍵", /\b(gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,})/],
  ["Stripe の秘密の鍵", /\b[rs]k_live_[0-9A-Za-z]{10,}/],
  ["AWS の鍵", /\bAKIA[0-9A-Z]{16}\b/],
  ["Slack の鍵", /\bxox[abprs]-[0-9A-Za-z-]{10,}/],
  ["SendGrid の鍵", /\bSG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}/],
  ["パスワードつきの DB の住所", /\bpostgres(?:ql)?:\/\/[^\s:@/"'`]+:[^\s@/"'`]+@/],
];
const JWT = /\beyJ[A-Za-z0-9_-]{8,}\.(eyJ[A-Za-z0-9_-]{8,})\.[A-Za-z0-9_-]{8,}/g;

/** 中身に鍵か見張りの値があるか（見つけた物の名前の一覧。値そのものは出さない） */
export function findSecrets(text, canary) {
  const out = new Set();
  if (canary && text.includes(canary)) out.add("サーバーだけが読む設定の値（見張りの値）");
  for (const [name, re] of SECRET_PATTERNS) if (re.test(text)) out.add(name);
  for (const m of text.matchAll(JWT)) {
    try {
      const payload = JSON.parse(Buffer.from(m[1], "base64url").toString("utf8"));
      if (payload && payload.role === "service_role") out.add("Supabase の service_role の鍵");
    } catch {
      // JWT の形でない物は数えない
    }
  }
  return [...out];
}

const TEXT_FILE = /\.(js|mjs|cjs|css|json|txt|html|map|svg|xml|webmanifest|rsc)$/i;
function walkFiles(dir, root, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    const st = lstatSync(full);
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) walkFiles(full, root, out);
    else if (st.isFile() && TEXT_FILE.test(name) && st.size <= 20 * 1024 * 1024) out.push(relative(root, full).split("\\").join("/"));
  }
  return out;
}

// ---- ログインしていない人で動かす（login・test-routes・client-secrets） ----
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

async function request(base, path, method) {
  const headers = { origin: base, "idempotency-key": "00000000-0000-4000-8000-00000000f0f0", "if-match": '"forma-gate"', accept: "*/*" };
  const init = { method, redirect: "manual", headers, signal: AbortSignal.timeout(15_000) };
  if (method !== "GET") {
    headers["content-type"] = "application/json";
    init.body = "{}";
  }
  const res = await fetch(new URL(path, base), init);
  const body = await res.text();
  return { status: res.status, location: res.headers.get("location"), body };
}

/** 組み立てた物と動いているサーバーで3つを確かめる。結果は { login, testRoutes, clientSecrets } の文の一覧 */
export async function runAppChecks({ base, app, canary, publicRoutes, files = null, fetchOne = request }) {
  const read = (p) => JSON.parse(readFileSync(join(app, p), "utf8"));
  const routes = routesFromManifest(read(".next/app-path-routes-manifest.json"));
  const routesManifest = existsSync(join(app, ".next/routes-manifest.json")) ? read(".next/routes-manifest.json") : {};
  const login = [];
  const clientSecrets = [];
  const testRoutes = testRouteProblems(routes, routesManifest);
  if (routes.length === 0) login.push("組み立てた物に画面も窓口もありません");
  if (files) login.push(...missingFromManifest(routesFromFiles(files), routes));
  const scan = (where, text) => {
    for (const name of findSecrets(text, canary)) clientSecrets.push(`${where}：${name}が画面に届く所にあります`);
  };
  for (const r of routes) {
    const path = concretePath(r.path);
    if (path === null) continue;
    const open = isPublic(r.path, r.kind === "page" ? publicRoutes.pages : publicRoutes.routes);
    for (const method of r.kind === "page" || open ? ["GET"] : METHODS) {
      let res;
      try {
        res = await fetchOne(base, path, method);
      } catch (error) {
        login.push(`${method} ${r.path}：返事がありません（${error?.name ?? "error"}）`);
        continue;
      }
      scan(`${method} ${r.path} の返事`, res.body);
      if (open) continue;
      const problem = judgeUnauthenticated(r.kind, res.status, res.location, base);
      if (problem) login.push(`${method} ${r.path}：${problem}`);
    }
  }
  for (const path of TEST_PROBES) {
    try {
      const res = await fetchOne(base, path, "GET");
      if (res.status >= 200 && res.status < 300) testRoutes.push(`${path}：ログインしていなくても試験用の住所が答えます（${res.status}）`);
    } catch {
      // 返事が無いのは見えないのと同じ
    }
  }
  for (const dir of [".next/static", "public"]) {
    for (const file of walkFiles(join(app, dir), app)) scan(file, readFileSync(join(app, file), "utf8"));
  }
  return { login, testRoutes: [...new Set(testRoutes)], clientSecrets: [...new Set(clientSecrets)] };
}

// ---- semgrep の結果（根の forma/ だけを数えない） ----
// --exclude は名前の型で、どの深さの forma という段も外す（lib/forma/ を素通りさせない）。外すのは根の forma/（FORMA の部品）だけ
const normalPath = (p) => String(p ?? "").replace(/\\/g, "/").replace(/^\/src\//, "").replace(/^(\.\/)+/, "");
/** ::error の file= などの値の書き方（GitHub の決まり：% は %25、改行は %0D・%0A、: は %3A、, は %2C）。場所に改行や :: があっても、別の注記や別の値にならない */
export function annotationValue(value) {
  return String(value ?? "").replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A").replace(/:/g, "%3A").replace(/,/g, "%2C");
}

/** semgrep の --json の結果から、数える指摘（根の forma/ の下を除く）。読めなければ null */
export function semgrepFindings(report) {
  if (!report || typeof report !== "object" || !Array.isArray(report.results)) return null;
  return report.results
    .map((r) => ({ path: normalPath(r.path), line: r.start?.line ?? null, rule: String(r.check_id ?? "") }))
    .filter((r) => !r.path.startsWith("forma/"));
}

// ---- 画面と窓口の一覧（この版の git の app/ のファイルから。組み立てで書かれる一覧と突き合わせる） ----
const ROUTE_FILE = /^app\/(.*\/)?(page|route)\.(tsx|ts|jsx|js|mdx)$/;
/** app/ のファイルの一覧から、住所の一覧（傍受・並べた枠・_ で始まる私の置き場は数えない。かっこの組は住所から外す） */
export function routesFromFiles(paths) {
  const out = [];
  for (const path of paths) {
    const m = ROUTE_FILE.exec(path);
    if (!m) continue;
    const segs = (m[1] ?? "").split("/").filter(Boolean);
    if (segs.some((s) => s.startsWith("_") || s.startsWith("@") || s.startsWith("(."))) continue;
    const route = `/${segs.filter((s) => !(s.startsWith("(") && s.endsWith(")"))).join("/")}`;
    out.push({ path: route, kind: m[2] === "page" ? "page" : "route" });
  }
  return out;
}

/** git の一覧にあって、組み立ての一覧に無い住所（組み立てで一覧が書き換えられた・叩かれずに残る住所） */
export function missingFromManifest(fromFiles, fromManifest) {
  const have = new Set(fromManifest.map((r) => `${r.kind} ${r.path}`));
  return fromFiles.filter((r) => !have.has(`${r.kind} ${r.path}`)).map((r) => `${r.path}：この版の app/ にある${r.kind === "page" ? "画面" : "窓口"}が、組み立てた物の一覧にありません`);
}

// ---- 台本として動かすとき ----
function output(values) {
  const file = process.env.GITHUB_OUTPUT;
  const lines = Object.entries(values).map(([k, v]) => `${k}=${v}`);
  if (file) appendFileSync(file, `${lines.join("\n")}\n`);
  for (const line of lines) process.stdout.write(`${line}\n`);
}
const report = (title, problems) => {
  for (const p of problems) process.stdout.write(`::error::${title}：${p.replace(/[\r\n]+/g, " ")}\n`);
  if (problems.length === 0) process.stdout.write(`${title}：合格\n`);
};
const arg = (argv, name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};
const git = (args) => execFileSync("git", ["--no-replace-objects", ...args], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
const trackedFiles = () => git(["ls-files", "-z"]).split("\0").filter(Boolean);
const textOf = (path) => {
  try {
    const buf = readFileSync(path);
    return buf.length > 5 * 1024 * 1024 || buf.includes(0) ? null : buf.toString("utf8");
  } catch {
    return null;
  }
};

async function main(argv) {
  const cmd = argv[0];
  if (cmd === "plan") {
    const paths = trackedFiles();
    const sets = planSets(paths, textOf);
    const sources = paths.filter((p) => /\.(ts|tsx|js|mjs|cjs|mts)$/.test(p) && !p.startsWith("tests/") && !p.startsWith(".github/")).map(textOf).filter((t) => t !== null);
    output({ walls: sets.walls.join(" "), idor: sets.idor.join(" "), permissions: sets.permissions.join(" "), db: sets.db.join(" "), canary_names: canaryNames(sources).join(" ") });
    return 0;
  }
  if (cmd === "security-todo") {
    const hits = findSecurityTodos(trackedFiles().map((path) => ({ path, text: textOf(path) ?? "" })));
    for (const h of hits) process.stdout.write(`::error file=${annotationValue(h.path)},line=${h.line}::SECURITY-TODO が残っています（直してから消してください）\n`);
    process.stdout.write(`SECURITY-TODO：${hits.length} 件\n`);
    return hits.length === 0 ? 0 : 1;
  }
  if (cmd === "catalog-sql") {
    process.stdout.write(catalogSql());
    return 0;
  }
  if (cmd === "catalog") {
    let catalog = null;
    try {
      catalog = JSON.parse(readFileSync(argv[1], "utf8"));
    } catch {
      catalog = null;
    }
    const problems = catalogProblems(catalog);
    report("DB の壁", problems);
    return problems.length === 0 ? 0 : 1;
  }
  if (cmd === "test-report") {
    let data = null;
    try {
      data = JSON.parse(readFileSync(argv[1], "utf8"));
    } catch {
      data = null;
    }
    const root = resolve(arg(argv, "--root") ?? ".");
    const files = argv.slice(2).filter((a, i, all) => a !== "--root" && all[i - 1] !== "--root");
    const problems = files.length === 0 ? ["試験のファイルがありません"] : testReportProblems(data, files, root);
    report("試験の組", problems);
    return problems.length === 0 ? 0 : 1;
  }
  if (cmd === "app") {
    const base = arg(argv, "--base");
    const app = arg(argv, "--app");
    const canary = arg(argv, "--canary");
    const publicRoutes = JSON.parse(readFileSync(arg(argv, "--public"), "utf8"));
    if (!base || !app || !canary || canary.length < 16) throw new Error("--base・--app・--canary（16字以上）が要ります");
    const listFile = arg(argv, "--files");
    const files = listFile ? readFileSync(listFile, "utf8").split("\0").filter(Boolean) : null;
    const r = await runAppChecks({ base, app, canary, publicRoutes, files });
    report("ログインなし（login）", r.login);
    report("試験用の住所（test-routes）", r.testRoutes);
    report("画面のコードの鍵（client-secrets）", r.clientSecrets);
    const ok = (list) => (list.length === 0 ? "success" : "failure");
    output({ login: ok(r.login), test_routes: ok(r.testRoutes), client_secrets: ok(r.clientSecrets) });
    return 0;
  }
  if (cmd === "semgrep") {
    let data = null;
    try {
      data = JSON.parse(readFileSync(argv[1], "utf8"));
    } catch {
      data = null;
    }
    const found = semgrepFindings(data);
    if (found === null) {
      process.stdout.write("::error::semgrep の結果（JSON）が読めません\n");
      return 1;
    }
    for (const f of found) process.stdout.write(`::error file=${annotationValue(f.path)}${f.line ? `,line=${Number(f.line)}` : ""}::semgrep：${f.rule.replace(/[\r\n]+/g, " ")}\n`);
    process.stdout.write(`semgrep：${found.length} 件（根の forma/ は数えない）\n`);
    return found.length === 0 ? 0 : 1;
  }
  process.stderr.write("使い方：node checks.mjs plan|security-todo|catalog-sql|catalog|test-report|app|semgrep\n");
  return 2;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error) => {
      process.stdout.write(`::error::関所の検査の台本が動きませんでした（${String(error?.message ?? error).replace(/[\r\n]+/g, " ")}）\n`);
      process.exit(1);
    },
  );
}
