import { afterEach, describe, expect, it, vi } from "vitest";

// サーバーの設定（lib/env.ts）の確かめ。値は形を満たすだけの作り物。
const BASE = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_PUBLISHABLE_KEY: "placeholder",
  DATABASE_URL: "postgres://127.0.0.1:1/none",
};

async function loadWith(values: Record<string, string | undefined>) {
  vi.resetModules();
  for (const [name, value] of Object.entries(values)) vi.stubEnv(name, value);
  return import("@/lib/env");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("serverEnv", () => {
  it("そろっていれば値を返し、許すドメインは既定で社内のドメイン", async () => {
    const { serverEnv } = await loadWith({ ...BASE, ALLOWED_EMAIL_DOMAIN: undefined });
    const env = serverEnv();
    expect(env.DATABASE_URL).toBe(BASE.DATABASE_URL);
    expect(env.ALLOWED_EMAIL_DOMAIN).toBe("mediabirth.co.jp");
  });

  it("足りない設定は名前だけを挙げて止まり、値は出さない", async () => {
    const { serverEnv } = await loadWith({ ...BASE, DATABASE_URL: undefined, SUPABASE_PUBLISHABLE_KEY: "" });
    expect(() => serverEnv()).toThrow(/DATABASE_URL/);
    expect(() => serverEnv()).toThrow(/SUPABASE_PUBLISHABLE_KEY/);
  });

  it("DB の住所が postgres の形でなければ止まる", async () => {
    const { serverEnv } = await loadWith({ ...BASE, DATABASE_URL: "mysql://127.0.0.1/none" });
    expect(() => serverEnv()).toThrow(/DATABASE_URL/);
  });

  it("Supabase の住所が URL でなければ止まる", async () => {
    const { serverEnv } = await loadWith({ ...BASE, NEXT_PUBLIC_SUPABASE_URL: "not a url" });
    expect(() => serverEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });
});
