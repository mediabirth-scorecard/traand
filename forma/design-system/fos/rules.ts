// 1画面の決まり（DS v18 の各部品の README の「1画面に1つ」など）を、描いた画面の HTML から確かめる。
// 部品は根の要素に data-fos（部品の名前）と、数える印（data-fos-primary・data-fos-size・data-fos-status-surface・data-fos-signal・data-fos-toast）を付ける。
// 試験（tests/components/fos-rules.test.ts）と、画面の見た目の検査（計画 PR-6 の visual.mjs・画面の講評）が同じ物を使う。
// ここは画面の外の道具なので、React も DOM も使わない（文字列だけ）。
// 第19版：言葉の決まり（auditFosText。文字の量・出さない言葉・用語集）も同じ形で確かめる。
import { FOS_AVOIDED_WORDS, FOS_BANNED_WORDS, FOS_TEXT_BUDGET, textLength, visibleText } from "./words";

/** 業務の画面（一覧・承認・設定）か、顔の画面（ホーム・ポータル・公開ページ）か */
export type ScreenKind = "work" | "face";

export type FosRuleProblem = {
  /** 決まりの名前（変えない。検査の結果を数えるときの鍵） */
  rule:
    | "one-primary"
    | "one-giant-number"
    | "one-hero-lg"
    | "one-status-surface"
    | "one-dot-field"
    | "one-toast"
    | "one-gauge"
    | "signal-tiles-max-2"
    | "face-part-on-work-screen";
  /** 画面に出せる日本語（何が起きたか＋どうすればよいか） */
  message: string;
  count: number;
};

const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

// 数える印（正規表現は全て決まった形。入力から作らない）
const PRIMARY = /\sdata-fos-primary(?:=""|(?=[\s>/]))/g;
const TOAST = /\sdata-fos-toast(?:=""|(?=[\s>/]))/g;
const DOT_FIELD = /\sdata-fos="DotField"/g;
const GAUGE = /\sdata-fos="Gauge"/g;
const GIANT = /\sdata-fos="BigNumber"[^>]*\sdata-fos-size="giant"/g;
const HERO_LG = /\sdata-fos="HeroHeadline"[^>]*\sdata-fos-size="lg"/g;
const STATUS_SURFACE = /\sdata-fos-status-surface="[a-z]+"/g;
const SIGNAL = /\sdata-fos-signal="[a-z]+"/g;
const PART = /\sdata-fos="([A-Za-z]+)"/g;

/**
 * 業務の画面に置かない顔の部品（DS v18 10-components の「画面」の列が「顔」の物）。
 * 第19版で BigNumber（全ての大きさ）と Gauge も顔だけにした（FINIS 2026-10-27 の3：一覧・業務の画面の件数はタブの横の小さな数字、
 * 0件は EmptyState の1行。部品の型も screen="face" を必須にした）
 */
export const FACE_ONLY_PARTS = ["BigNumber", "Gauge", "StatusBand", "StopPanel", "HeroHeadline", "MetricTile", "CardStack", "ActionDisc", "DotField", "TactileToggle", "TactileSlider"] as const;

/**
 * 描いた画面（HTML）が1画面の決まりに合っているか。合わない所の並び（空なら合っている）。
 * kind を渡すと、業務の画面に顔の部品・極大の数字が無いことも確かめる。
 * 主の操作は画面全体で数える（Button README の「1つの帯・1つのタイルに1つ」より強い。1画面に主を2つ置く型は作らない）。
 * giant・lg は部品が描く属性の並び（data-fos の後に data-fos-size）に合わせて数える。部品の外で同じ属性を書かない。
 */
export function auditFosMarkup(html: string, options: { kind?: ScreenKind } = {}): FosRuleProblem[] {
  const out: FosRuleProblem[] = [];
  const primary = count(html, PRIMARY);
  if (primary > 1) out.push({ rule: "one-primary", count: primary, message: `主の操作が ${primary} 個あります。主ボタン（ActionDisc を含む）は1画面に1つにして、ほかは弱いボタンか文字だけにしてください。` });

  const giant = count(html, GIANT);
  if (giant > 1) out.push({ rule: "one-giant-number", count: giant, message: `極大の数字（giant）が ${giant} 個あります。giant は1画面に1つにして、ほかは xl か lg にしてください。` });

  const heroLg = count(html, HERO_LG);
  if (heroLg > 1) out.push({ rule: "one-hero-lg", count: heroLg, message: `大きい二段の見出し（HeroHeadline lg）が ${heroLg} 個あります。lg は1画面に1つにして、ほかは md か sm にしてください。` });

  const surfaces = count(html, STATUS_SURFACE);
  if (surfaces > 1) out.push({ rule: "one-status-surface", count: surfaces, message: `状態の色の面が ${surfaces} 個あります。色の面は1画面に1つにして、ほかの状態は Lamp で見せてください。` });

  const dots = count(html, DOT_FIELD);
  if (dots > 1) out.push({ rule: "one-dot-field", count: dots, message: `点の地紋（DotField）が ${dots} 個あります。地紋は1画面に1つにしてください。` });

  const gauges = count(html, GAUGE);
  if (gauges > 1) out.push({ rule: "one-gauge", count: gauges, message: `計器（Gauge）が ${gauges} 個あります。計器は顔の画面に1つにして、ほかは数字と言葉（「上限 3,000円のうち 1,240円」）にしてください。` });

  const toasts = count(html, TOAST);
  if (toasts > 1) out.push({ rule: "one-toast", count: toasts, message: `トーストが ${toasts} 個重なっています。トーストは1つだけにして、前の知らせは閉じてから出してください。` });

  const signals = count(html, SIGNAL);
  if (signals > 2) out.push({ rule: "signal-tiles-max-2", count: signals, message: `差し色のタイルが ${signals} 枚あります。差し色は1画面に2枚までにして、ほかは土の地か surface にしてください。` });

  if (options.kind === "work") {
    const faceOnly = new Set<string>(FACE_ONLY_PARTS);
    const face = [...html.matchAll(PART)].filter((m) => faceOnly.has(m[1] ?? "")).length;
    const n = face;
    if (n > 0) out.push({ rule: "face-part-on-work-screen", count: n, message: `業務の画面に顔の部品が ${n} 個あります。業務の画面は Table・Field・Tabs の件数などで組み、大きな数字・計器・色の面は顔の画面だけにしてください。` });
  }
  return out;
}

export type FosTextProblem = {
  rule: "text-budget" | "banned-word" | "avoided-word";
  message: string;
  count: number;
};

/**
 * 描いた画面（HTML）の言葉が FOS の言葉の決まり（words.ts）に合っているか（第19版）。合わない所の並び（空なら合っている）。
 * 文字の量（業務 300字・顔 150字。空白を除く）、出さない言葉（開発の言葉・英語の見出し）、用語集で使わない言葉を数える
 */
export function auditFosText(html: string, options: { kind: ScreenKind }): FosTextProblem[] {
  const out: FosTextProblem[] = [];
  const text = visibleText(html);
  const n = textLength(text);
  const budget = FOS_TEXT_BUDGET[options.kind];
  if (n > budget) out.push({ rule: "text-budget", count: n, message: `文字が ${n} 字あります。${options.kind === "work" ? "業務" : "顔"}の画面は ${budget} 字までにして、消す・畳む・AI の要約1文にしてください。` });
  for (const w of FOS_BANNED_WORDS) {
    const hits = (text.match(new RegExp(w.re.source, w.re.flags.includes("g") ? w.re.flags : `${w.re.flags}g`)) ?? []).length;
    if (hits > 0) out.push({ rule: "banned-word", count: hits, message: `出さない言葉（${w.name}）が ${hits} か所あります。画面から外すか、開いた時だけ出してください。` });
  }
  for (const w of FOS_AVOIDED_WORDS) {
    const hits = text.split(w).length - 1;
    if (hits > 0) out.push({ rule: "avoided-word", count: hits, message: `用語集で使わない言葉「${w}」が ${hits} か所あります。用語集の言葉に替えてください。` });
  }
  return out;
}

/**
 * 顔の画面のファイル（第19版。FINIS 2026-10-27 の3「BigNumber・Gauge・StatusBand・StopPanel は顔の画面（ホーム・プロダクトの最初）だけ」）。
 * 顔だけの部品（FACE_ONLY_PARTS）と顔の型（FaceHome）、`screen="face"` は、ここに合うファイルの中だけで書く。
 * 業務の画面のファイルは、ここに合うファイルを読み込まない（顔の部品を包んだ部品を業務の画面に持ち込まない）。
 * FORMA 本体：ホーム（/home・/owner-home・/）・プロダクトの最初（/products/[symbol] の page.tsx）・顧客の最初（/client/[symbol]）・入口（/login）。
 * プロダクトのひな形：ホーム（app/page.tsx）・入口（app/login/）。顔の画面を足すときは、この並びを1行足す（業務の画面は足さない）。
 * 試験（tests/components/fos-face-only.test.ts）が app/・components/（fos を除く）・lib/・ひな形の app/ のファイルをこれで確かめる
 */
export const FACE_SCREEN_FILES: readonly RegExp[] = [
  /^app\/\(staff\)\/page\.tsx$/,
  /^app\/\(staff\)\/home\//,
  /^app\/\(staff\)\/owner-home\//,
  // 段1 カード C4：プロダクトの最初は 1本のページ（app/(forma)/products/[symbol]）に替わった。旧のライン（帯・工程・止まり）は legacy-page.tsx のまま、ラインの横開きで出る
  /^app\/\(staff\)\/products\/\[symbol\]\/(legacy-)?page\.tsx$/,
  /^app\/client\/\[symbol\]\/(page|home)\.tsx$/,
  /^app\/\(auth\)\/login\//,
  /^templates\/product\/app\/page\.tsx\.tpl$/,
  /^templates\/product\/app\/login\//,
];

/** そのファイル（リポジトリの根からの住所。区切りは /）が顔の画面か */
export function isFaceScreenFile(file: string): boolean {
  const f = file.replace(/\\/g, "/");
  return FACE_SCREEN_FILES.some((re) => re.test(f));
}

/** 顔の画面の中だけで書く物：顔だけの部品と、顔の画面の型 */
export const FACE_ONLY_SOURCE_NAMES: readonly string[] = [...FACE_ONLY_PARTS, "FaceHome"];

// 旧 FOS の住所（`fos` を含む読み込み元）。第3版の部品 components/ui/fos（V3-01。同じ名前 BigNumber などを別に持つ）は数えない
const FOS_FROM_RE = /^(?!(?:@\/)?components\/ui\/fos(?:\/|$)|\.\/fos(?:\/|$)).*fos/;
// `..` を挟んだ読み込み元（`@/components/ui/fos/../../fos/parts`）は第3版の住所に見えても旧 FOS へ抜けるので、除外せず `fos` を含むだけで数える
const FOS_FROM = { test: (from: string): boolean => (from.split("/").includes("..") ? /fos/.test(from) : FOS_FROM_RE.test(from)) };
const NAMED_FROM = /\b(import|export)\s+(type\s+)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g;
const NAMESPACE_FROM = /\b(?:import|export)\s+\*\s+as\s+([A-Za-z_$][\w$]*)\s+from\s*["']([^"']+)["']/g;
const STAR_FROM = /\bexport\s+\*\s+from\s*["']([^"']+)["']/g;
// 名前空間の名前.部品の名前（正規表現は決まった形。入力から作らない）
const MEMBER = /(?<![\w$.])([A-Za-z_$][\w$]*)\s*\.\s*([A-Za-z_$][\w$]*)/g;
const SCREEN_FACE = /\bscreen\s*(?:=\s*\{?\s*|:\s*)["'`]face["'`]/;
const COMMENTS = /\/\*[\s\S]*?\*\/|(^|[^:"'`])\/\/[^\n]*/g;

/**
 * 画面のファイルの中身（文字列）で、顔だけの部品・顔の型・`screen="face"` を使っている所の名前の並び（重なりなし。空なら使っていない）。
 * 数える物：FOS の住所（`fos` を含む読み込み元）からの名前つきの読み込み（別名も元の名前で）と再 export（`export { … } from`）、
 * 名前空間の読み込み・再 export（`import * as F` の `F.BigNumber`）、FOS の丸ごとの再 export（`export * from`。中に顔の部品があるので数える）、`screen="face"`（注は除く）。
 * 型だけの読み込み（`type X`）は数えない。作り手のうっかりを止める試験で、わざとの迂回は追わない：
 * `createElement`・props の展開（`{...p}` で screen を渡す）・動的 import（`import("…")`・`dynamic()`）は見ない
 */
export function faceOnlyUses(source: string): string[] {
  const code = source.replace(COMMENTS, "$1");
  const hits = new Set<string>();
  const names = new Set(FACE_ONLY_SOURCE_NAMES);
  for (const m of code.matchAll(NAMED_FROM)) {
    if (m[2] || !FOS_FROM.test(m[4] ?? "")) continue;
    for (const raw of (m[3] ?? "").split(",")) {
      const item = raw.trim();
      if (item === "" || item.startsWith("type ")) continue;
      const name = item.split(/\s+as\s+/)[0]?.trim() ?? "";
      if (names.has(name)) hits.add(name);
    }
  }
  for (const m of code.matchAll(NAMESPACE_FROM)) {
    if (!FOS_FROM.test(m[2] ?? "")) continue;
    const ns = m[1] ?? "";
    for (const u of code.matchAll(MEMBER)) if (u[1] === ns && names.has(u[2] ?? "")) hits.add(u[2] ?? "");
    if (m[0].startsWith("export")) for (const n of names) hits.add(n);
  }
  for (const m of code.matchAll(STAR_FROM)) if (FOS_FROM.test(m[1] ?? "")) for (const n of names) hits.add(n);
  if (SCREEN_FACE.test(code)) hits.add('screen="face"');
  return [...hits];
}

/** ファイルの中身の読み込み元（静的な import・export … from・副作用の import）の並び。動的 import は見ない */
export function importSources(source: string): string[] {
  const code = source.replace(COMMENTS, "$1");
  const out = new Set<string>();
  for (const m of code.matchAll(/\b(?:import|export)\b[^"';]*?\bfrom\s*["']([^"']+)["']|\bimport\s*["']([^"']+)["']/g)) {
    const s = m[1] ?? m[2];
    if (s) out.add(s);
  }
  return [...out];
}
