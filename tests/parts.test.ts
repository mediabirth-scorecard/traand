import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// FORMA から取り込んだ部品の一覧（forma.parts.json）が読めること
describe("forma.parts.json", () => {
  it("デザインシステムと基本モジュールを版つきで持つ", () => {
    const manifest = JSON.parse(readFileSync(new URL("../forma.parts.json", import.meta.url), "utf8"));
    expect(manifest.designSystem.parts.length).toBeGreaterThan(0);
    expect(manifest.modules.map((m: { name: string }) => m.name)).toEqual(
      expect.arrayContaining(["login", "audit-log", "notifications", "approvals"]),
    );
    for (const part of [...manifest.designSystem.parts, ...manifest.modules]) {
      expect(part.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(part.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });
});
