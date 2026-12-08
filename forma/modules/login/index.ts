// 基本モジュール「ログイン」（FORMA の倉庫から取り込んだもの。書き換えない）
export const LOGIN_MODULE_VERSION = "1.3.0";
export { allowedEmailOf, decideSignIn, emailDomainOf, FORMA_PROVIDER, isStagingTester, loginProviderOf, SIGN_IN_PROVIDERS, STAGING_TESTER_NAME, type AuthUserLike, type SignInDecision } from "./policy";
export { currentUser, decideSignInNow, loadAllowedEmails, requireUser, type SignedInUser } from "./session";
