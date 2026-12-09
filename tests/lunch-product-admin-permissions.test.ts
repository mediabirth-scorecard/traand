import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PRODUCT_ADMIN_PATH, PRODUCT_ADMIN_TEXT, productAdminScreenFor } from "@/lib/lunch/product-admin-screen";

// プロダクトの管理者の最小の画面：管理者の印のある方だけが入れる（判定はサーバー）。
const user = { id: "00000000-0000-4000-8000-000000000001", email: "someone@example.com" };

describe("プロダクトの管理者の画面に入れる人", () => {
  it("ログインしていない人は入れない", async () => {
    let asked = false;
    const screen = await productAdminScreenFor({
      currentUser: async () => null,
      productAdminOf: async () => {
        asked = true;
        return true;
      },
    });
    expect(screen).toBe("unauthenticated");
    expect(asked).toBe(false);
  });

  it("管理者の印の無い社員は入れない", async () => {
    const screen = await productAdminScreenFor({ currentUser: async () => user, productAdminOf: async () => false });
    expect(screen).toBe("not_admin");
  });

  it("管理者の判定に失敗したときは入れない（閉じる側）", async () => {
    const screen = await productAdminScreenFor({
      currentUser: async () => user,
      productAdminOf: async () => {
        throw new Error("db down");
      },
    });
    expect(screen).toBe("not_admin");
  });

  it("管理者の印のある方は入れる", async () => {
    const seen: string[] = [];
    const screen = await productAdminScreenFor({
      currentUser: async () => user,
      productAdminOf: async (u) => {
        seen.push(u.id);
        return true;
      },
    });
    expect(screen).toBe("admin");
    expect(seen).toEqual([user.id]);
  });
});

describe("画面の通しテストの宣言（auto-join）", () => {
  it("宣言は home と admin の道と文だけで、admin の文は管理者の画面の見出しと同じ", () => {
    const decl = JSON.parse(readFileSync("tests/e2e-staging/invite.json", "utf8"));
    expect(Object.keys(decl).sort()).toEqual(["admin", "home", "mode"]);
    expect(decl.mode).toBe("auto-join");
    expect(decl.admin.path).toBe(PRODUCT_ADMIN_PATH);
    expect(decl.admin.path).not.toBe(decl.home.path);
    expect(decl.admin.text).toBe(PRODUCT_ADMIN_TEXT.title);
  });
});
