import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// 見た目と間の lint の基準（scripts/eslint/token-baseline.json）は、FORMA から届いた数より増やさない（FORMA の T69）。
// 減らすのはよい（直したら数え直す）。増やすと、この試験が落ちる。基準とこの試験の変更は管理者の確認が必須（CODEOWNERS）
const DELIVERED: Record<string, Record<string, number>> = {"app/cases/[id]/page.tsx": {"shelf: <button>": 1}, "app/cases/page.tsx": {"shelf: <button>": 1, "shelf: <table>": 1}};

function readBaseline(): Record<string, Record<string, number>> {
  try {
    return JSON.parse(readFileSync(new URL("../scripts/eslint/token-baseline.json", import.meta.url), "utf8")).files ?? {};
  } catch {
    return {};
  }
}

describe("lint の基準は増やさない", () => {
  it("どのファイルのどの項目も、届いた数以下", () => {
    for (const [file, keys] of Object.entries(readBaseline())) {
      for (const [key, count] of Object.entries(keys)) {
        expect(count, `${file}：${key}`).toBeLessThanOrEqual(DELIVERED[file]?.[key] ?? 0);
      }
    }
  });
});
