// 品質の関所の判定（FORMA のひな形。FORMA の #853）。計った結果（run.mjs が書く JSON）を、基準の表（bar.json）で判定する。
// ブラウザを使わない純粋な部分だけ。1つでも基準を超える・計れない・通しの動き（e2e）が落ちると、終わりの値 1 で止まる（CI が赤になる）。
// 使い方：node scripts/quality/judge.mjs quality-report.json
// 基準の表は FORMA の data/quality-bar の写しで、値を変えない。判定は FORMA の lib/schemas/quality-bar.ts の meetsMetric と同じ
// （値が無い・数でない・負の数は不合格。max ちょうどは合格）。丸めずに比べる（丸めると CLS 0.0004 が 0 になり、基準が緩むため）
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const BAR_PATH = fileURLToPath(new URL("./bar.json", import.meta.url));

export function loadBar(path = BAR_PATH) {
  return JSON.parse(readFileSync(path, "utf8"));
}

/** 基準の線そのものが有限の数か（"99999" のような文字・無限・負の数の線では判定しない） */
export function validMax(item) {
  return typeof item?.max === "number" && Number.isFinite(item.max) && item.max >= 0;
}

export function meets(item, value) {
  return validMax(item) && typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= item.max;
}

/**
 * @param {{ items: { key: string, label: string, metric: string, unit: string, max: number }[] }} bar
 * @param {{ screens?: { path: string, width: number, metrics?: Record<string, unknown>, error?: string }[], e2e?: { name: string, ok: boolean, message?: string }[] }} report
 * @returns {{ ok: boolean, problems: string[] }}
 */
export function judge(bar, report) {
  const problems = [];
  const items = Array.isArray(bar?.items) ? bar.items : [];
  if (items.length === 0) problems.push("基準の表（scripts/quality/bar.json）に項目がありません");
  for (const item of items) if (!validMax(item)) problems.push(`基準の表の「${item?.label ?? item?.key ?? "?"}」の線が数ではありません`);
  const screens = Array.isArray(report?.screens) ? report.screens : [];
  const e2e = Array.isArray(report?.e2e) ? report.e2e : [];
  if (screens.length === 0) problems.push("計った画面がありません（scripts/quality/screens.json）");
  if (e2e.length === 0) problems.push("通しの動き（e2e）が1つも動いていません");
  for (const flow of e2e) {
    if (flow?.ok !== true) problems.push(`通しの動き「${flow?.name ?? "名前なし"}」が落ちました：${flow?.message ?? "理由なし"}`);
  }
  for (const s of screens) {
    const where = `${s?.path ?? "?"}（幅 ${s?.width ?? "?"}）`;
    if (s?.error) problems.push(`${where} を計れませんでした：${s.error}`);
    for (const item of items) {
      const value = s?.metrics?.[item.metric];
      if (meets(item, value)) continue;
      const shown = typeof value === "number" && Number.isFinite(value) ? `${value}${item.unit === "ms" ? "ms" : ""}` : "計れない";
      problems.push(`${where} ${item.label}：${shown}（基準 ${item.max}${item.unit === "ms" ? "ms" : ""} 以下）`);
    }
  }
  return { ok: problems.length === 0, problems };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  if (!file) {
    process.stderr.write("使い方：node scripts/quality/judge.mjs <計った結果の JSON>\n");
    process.exit(2);
  }
  let report = null;
  try {
    report = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    report = null;
  }
  const result = report ? judge(loadBar(), report) : { ok: false, problems: [`計った結果（${file}）を読めませんでした`] };
  if (result.ok) {
    process.stdout.write(`品質の関所：合格（画面 ${report.screens.length}・通しの動き ${report.e2e.length}）\n`);
  } else {
    for (const p of result.problems) process.stdout.write(`::error::${p}\n`);
    process.stdout.write(`品質の関所：不合格（${result.problems.length} 件）\n`);
    process.exit(1);
  }
}
