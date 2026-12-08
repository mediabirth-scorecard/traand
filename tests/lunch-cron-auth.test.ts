import { describe, expect, it } from "vitest";
import { bearerTokenOf, isCronAuthorized } from "@/lib/lunch/cron-auth";
import { apiErrorResponse } from "@/lib/lunch/api-error";

// 定時の窓口の確かめ（docs/api-spec.md 3.9・3.10）。値は試験だけの作り物で、本物の秘密ではない。
const SECRET = "x".repeat(32);
const OTHER = "y".repeat(32);
const env = { CRON_SECRET: SECRET };

function headersOf(init: Record<string, string>): Headers {
  return new Headers(init);
}

describe("bearerTokenOf", () => {
  it("Bearer の中身を取り出す", () => {
    expect(bearerTokenOf(`Bearer ${SECRET}`)).toBe(SECRET);
  });
  it("形が違うときは null", () => {
    expect(bearerTokenOf(null)).toBeNull();
    expect(bearerTokenOf("")).toBeNull();
    expect(bearerTokenOf(SECRET)).toBeNull();
    expect(bearerTokenOf(`Basic ${SECRET}`)).toBeNull();
    expect(bearerTokenOf("Bearer ")).toBeNull();
  });
});

describe("isCronAuthorized", () => {
  it("合う Bearer だけを受ける", () => {
    expect(isCronAuthorized(headersOf({ authorization: `Bearer ${SECRET}` }), env)).toBe(true);
  });

  it("違う値・長さの違う値・無い値は受けない", () => {
    expect(isCronAuthorized(headersOf({ authorization: `Bearer ${OTHER}` }), env)).toBe(false);
    expect(isCronAuthorized(headersOf({ authorization: `Bearer ${SECRET}x` }), env)).toBe(false);
    expect(isCronAuthorized(headersOf({ authorization: `Bearer ${SECRET.slice(0, -1)}` }), env)).toBe(false);
    expect(isCronAuthorized(headersOf({}), env)).toBe(false);
  });

  it("社員の Cookie だけでは受けない", () => {
    expect(isCronAuthorized(headersOf({ cookie: `sb-session=${OTHER}` }), env)).toBe(false);
  });

  it("秘密が置かれていない・短いときは、どの呼び出しも受けない（閉じる側）", () => {
    expect(isCronAuthorized(headersOf({ authorization: "Bearer " }), {})).toBe(false);
    expect(isCronAuthorized(headersOf({ authorization: "Bearer undefined" }), {})).toBe(false);
    expect(isCronAuthorized(headersOf({ authorization: "Bearer short" }), { CRON_SECRET: "short" })).toBe(false);
  });

  it("断るときは 401 cron_unauthorized で、秘密を本文に出さない", async () => {
    const res = apiErrorResponse("cron_unauthorized");
    expect(res.status).toBe(401);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = await res.json();
    expect(body.error.code).toBe("cron_unauthorized");
    expect(JSON.stringify(body)).not.toContain(SECRET);
  });
});
