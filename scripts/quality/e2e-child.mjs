// 通しの動き（e2e）を1本だけ動かす子の process（FORMA のひな形。FORMA の #853）。run.mjs（親）が1本ごとに別の組で立て、時間の上限で止める。
// 合否は終わりの値だけ。計った数字・判定・結果の記録は親だけが持つ。
// CI（FORMA の #870）では、ひな形の通しの動きの子は runner で、プロダクトの通しの動きの子（--file）は sudo の無い別の利用者（forma-e2e）で動く。
// 親は子が終わるたびにその利用者の process を全て止める。この子が読むのは root の置き場（このコミットの git の記録から出した物）の
// tests/e2e だけで、そこにも道具にも書けない。プロダクトの通しの動きが読み込めるのは node の部品と tests/e2e の中のファイルだけ
//   --template <番号>：ひな形の通しの動き（このコミットの flows.mjs）。tests/e2e は読まない
//   --file <tests/e2e/名前.e2e.mjs> --list：そのファイルの通しの動きの名前の一覧を JSON で1行出す（読むのはそのファイルだけ）
//   --file <tests/e2e/名前.e2e.mjs> --index <番号>：そのファイルの1本を動かす
// 落ちたら1行の理由を stderr に出して終わりの値 1
import { join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { flows as templateFlows } from "./flows.mjs";
import { FLOW_TIMEOUT_MS, WIDTHS, loadTools, newContext, shortError } from "./run.mjs";

/** プロダクトの通しの動きのファイル（tests/e2e の直下の *.e2e.mjs）だけを読む */
export async function productFlows(root, file) {
  const dir = join(root, "tests", "e2e");
  const full = resolve(root, file);
  if (!full.startsWith(`${dir}${sep}`) || full.slice(dir.length + 1).includes(sep) || !full.endsWith(".e2e.mjs")) throw new Error("通しの動きのファイルの場所が違います");
  const mod = await import(pathToFileURL(full).href);
  return (mod.flows ?? []).filter((f) => f && typeof f.name === "string" && typeof f.run === "function");
}

async function main(argv) {
  const get = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
  const root = resolve(get("--root") ?? process.cwd());
  let flow;
  if (argv.includes("--template")) {
    flow = templateFlows[Number(get("--template"))];
  } else {
    const flows = await productFlows(root, get("--file") ?? "");
    if (argv.includes("--list")) {
      process.stdout.write(`\n${JSON.stringify(flows.map((f) => f.name))}\n`);
      return;
    }
    flow = flows[Number(get("--index"))];
  }
  if (!flow) throw new Error("その番号の通しの動きはありません");
  const base = get("--base");
  const { chromium } = loadTools(resolve(get("--global")));
  const browser = await chromium.launch();
  try {
    const context = await newContext(browser, base, WIDTHS[0]);
    const page = await context.newPage();
    page.setDefaultTimeout(FLOW_TIMEOUT_MS / 4);
    await flow.run({ page, request: context.request, base });
    await context.close();
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then(
    () => process.exit(0),
    (error) => {
      process.stderr.write(`${shortError(error)}\n`);
      process.exit(1);
    },
  );
}
