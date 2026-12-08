// 公開した後の見張り（FORMA の倉庫のモジュール「見張り」）。サーバーで起きたエラーを、個人情報を除いて FORMA に知らせる。
// 中身はモジュールの側にある。このファイルは書き換えない（管理者の確認が要る：.github/CODEOWNERS）
export { onRequestError } from "@/forma/modules/monitoring";
