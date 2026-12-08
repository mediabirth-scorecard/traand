// 通しの動き（e2e）（FORMA のひな形。FORMA の #853）。scripts/quality/e2e-child.mjs が子の process で1本ずつ動かす。
// ここはひな形が置いた最低限の物で、変えない（CODEOWNERS）。プロダクトの通しの動きは tests/e2e/<名前>.e2e.mjs に新しいファイルとして足す
// （同じ形で flows を export する）。計る画面は処理ではなくデータで、scripts/quality/screens.json と tests/e2e/<名前>.screens.json（住所の配列）。
// 計る画面はログインしていない人が開ける画面だけ（CI には本物のログインと DB が無い。ログインの要る画面はログインへ送られる）
import assert from "node:assert/strict";

export const PRODUCT_NAME = "試しの回 2026-12-08";

/** @type {{ name: string, run: (ctx: { page: import("playwright").Page, request: import("playwright").APIRequestContext, base: string }) => Promise<void> }[]} */
export const flows = [
  {
    name: "ログインしていない人は、ログインの画面へ送られる",
    async run({ page, base }) {
      await page.goto(`${base}/`, { waitUntil: "load" });
      assert.equal(new URL(page.url()).pathname, "/login");
      // 見た目の印（data-fos・class）に頼らず、役割（main の中の見出しの1段目・リンク）と文言で見る（FORMA のカード LOOK-ZERO-E）
      assert.equal((await page.getByRole("main").getByRole("heading", { level: 1 }).textContent())?.trim(), PRODUCT_NAME);
      assert.equal(await page.getByRole("link", { name: "Googleでログイン" }).getAttribute("href"), "/auth/login");
    },
  },
  {
    name: "稼働の確かめが答える",
    async run({ request, base }) {
      const res = await request.get(`${base}/api/health`);
      assert.equal(res.status(), 200);
      assert.deepEqual(await res.json(), { ok: true });
    },
  },
];
