import { describe, expect, it } from "vitest";
import { LOGIN_ERROR_MESSAGES, loginErrorKind, loginErrorMessage } from "@/app/login/login-error";

// ログインの画面の、入れなかった理由の1行（FORMA の #1062）
describe("ログインの画面の理由の1行", () => {
  it("?error=failed・?error=not_allowed・#error_code=signup_disabled のそれぞれに短い日本語を出す", () => {
    expect(loginErrorMessage("?error=failed", "")).toBe(LOGIN_ERROR_MESSAGES.failed);
    expect(loginErrorMessage("?error=not_allowed", "")).toBe("ログインできませんでした（社内のアカウントで入ってください）");
    expect(loginErrorMessage("", "#error=access_denied&error_code=signup_disabled&error_description=Signups+not+allowed+for+this+instance")).toBe(
      LOGIN_ERROR_MESSAGES.signup_disabled,
    );
  });

  it("戻り先が ?error=failed に送り、# が残ったときは、# の詳しい理由を出す", () => {
    expect(loginErrorKind("?error=failed", "#error=access_denied&error_code=signup_disabled")).toBe("signup_disabled");
  });

  it("社内のドメインでない人を Hook が断ったとき（access_denied・hook の印）も、社内のアカウントで入る文にする", () => {
    expect(loginErrorKind("?error=failed", "#error=access_denied&error_code=unexpected_failure")).toBe("signup_disabled");
    expect(loginErrorKind("", "#error=server_error&error_code=hook_payload_invalid")).toBe("signup_disabled");
  });

  it("Google の画面で本人が取りやめた（access_denied だけで、登録を断った文でない）ときは、社内のアカウントで入る文を出さない", () => {
    expect(loginErrorKind("", "#error=access_denied")).toBe("cancelled");
    expect(loginErrorKind("?error=failed", "#error=access_denied&error_description=The+user+denied+access")).toBe("cancelled");
    expect(loginErrorMessage("", "#error=access_denied")).not.toContain("社内のアカウント");
    // 登録を断った文があれば、取りやめではない
    expect(loginErrorKind("", "#error=access_denied&error_description=Sign+ups+are+limited+to+the+company+domain.")).toBe("signup_disabled");
    expect(loginErrorKind("", "#error=access_denied&error_description=Signups+not+allowed+for+this+instance")).toBe("signup_disabled");
  });

  it("知らない # の error は failed と同じ文。理由が無ければ何も出さない", () => {
    expect(loginErrorKind("", "#error=server_error&error_code=unexpected_failure")).toBe("failed");
    expect(loginErrorMessage("", "")).toBeNull();
    expect(loginErrorMessage("?next=/me", "#section")).toBeNull();
    expect(loginErrorMessage("?error=<script>", "")).toBeNull();
  });

  it("どの文も日本語で、感嘆符を使わない", () => {
    for (const message of Object.values(LOGIN_ERROR_MESSAGES)) {
      expect(message).toMatch(/ログイン|入れません/);
      expect(message).not.toMatch(/[!！]/);
    }
  });
});
