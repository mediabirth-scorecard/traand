// ログインの画面に出す、入れなかった理由の1行（FORMA のひな形。FORMA の #1062）。純粋な関数（tests/login-error.test.ts）。react を読まない（Server Component からも読める）。
// 見た目（JSX・CSS・デザインシステムの部品）はここに置かない。どんな見た目のログインの画面からも LOGIN_PATH・startLogin を呼べる。
// 画面で住所を読むフック（useLoginErrorMessage・useLoginAction）は use-login.ts（use client の印つき）にある（FORMA のカード LOOK-ZERO-E）
// - ?error=failed：Google から戻ったところで失敗した（ひな形の戻り先 forma/modules/login/routes/callback.ts）
// - ?error=not_allowed：社内のドメインでない・Google でない・メールが確かめられていない（decideSignIn が断った）
// - #error_code=signup_disabled：Supabase が新しい人の登録を断った（戻り先を通る前に、住所の # の後ろに付いて戻る）
// - # の error=access_denied・error_code が hook で始まる物：社内のドメインでない人を Hook が断った（どの印で戻るかは Supabase の公式の文に
//   明記が無いので、断られた形はまとめて signup_disabled と同じ文にする）
// - # の error=access_denied で、error_code が無く、文（error_description）が登録を断った物でない：Google の画面で本人が取りやめた見込み
//   （cancelled。「社内のアカウントで」の文は出さない。FORMA の PR-1103-r2 低5）
// どれにも当たらない # の error は、?error=failed と同じ文にする。どれも無ければ null（何も出さない）

export type LoginErrorKind = "failed" | "not_allowed" | "signup_disabled" | "cancelled";

export const LOGIN_ERROR_MESSAGES: Record<LoginErrorKind, string> = {
  failed: "ログインできませんでした。もう一度お試しください（続くときは管理者に知らせてください）",
  not_allowed: "ログインできませんでした（社内のアカウントで入ってください）",
  signup_disabled: "このアカウントではまだ入れません（社内のアカウントで入ってください。続くときは管理者に知らせてください）",
  cancelled: "ログインを取りやめました。入るときは、もう一度 Google でログインしてください",
};

// 登録を断ったことを表す文（Supabase の「Signups not allowed」と、ひな形の Hook の「Sign ups are limited to …」）
const REFUSED_DESCRIPTION = /sign ?ups?\b|signup|limited to/i;

/** 住所の ? の後ろ（search）と # の後ろ（hash）から、出す理由を決める。# の理由を先に見る（Supabase が付けた、より詳しい理由） */
export function loginErrorKind(search: string, hash: string): LoginErrorKind | null {
  const fromHash = new URLSearchParams(hash.replace(/^#/, ""));
  const code = fromHash.get("error_code") ?? "";
  if (code === "signup_disabled" || code.startsWith("hook")) return "signup_disabled";
  if (fromHash.get("error") === "access_denied") {
    return code === "" && !REFUSED_DESCRIPTION.test(fromHash.get("error_description") ?? "") ? "cancelled" : "signup_disabled";
  }
  const query = new URLSearchParams(search.replace(/^\?/, ""));
  const error = query.get("error");
  if (error === "not_allowed") return "not_allowed";
  if (error === "failed") return "failed";
  if (fromHash.has("error") || fromHash.has("error_code")) return "failed";
  return null;
}

export function loginErrorMessage(search: string, hash: string): string | null {
  const kind = loginErrorKind(search, hash);
  return kind ? LOGIN_ERROR_MESSAGES[kind] : null;
}

/** ログインの窓口。画面を丸ごと読み直して移る（next/link の先読みで窓口を叩かない） */
export const LOGIN_PATH = "/auth/login";

/** ログインを始める：窓口 LOGIN_PATH へ画面を丸ごと読み直して移る（ボタンで始める見た目のとき。リンクなら href={LOGIN_PATH} の <a>） */
export function startLogin(location: Pick<Location, "assign"> = window.location): void {
  location.assign(LOGIN_PATH);
}
