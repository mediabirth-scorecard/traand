import { createHmac, hkdfSync } from "node:crypto";

// 基本モジュール「アプリの秘密の鍵」（FORMA の倉庫から取り込んだもの。書き換えない）
// FORMA が検証と本番に置く秘密の元 APP_SECRET（環境ごとに 32 バイトの乱数）から、用途の名前で鍵を導く（HKDF・SHA-256）。
// - HMAC などの鍵が要るときは、新しい環境変数の名前を作らず、ここで用途の名前（例 "employee-subject"）を決めて導く
// - 秘密の元が無い・短いときは鍵を返さず投げる（閉じる側。仮の鍵や、ほかの秘密から作った鍵では動かない）
// - 秘密の元と導いた鍵の値は、ログ・エラー・画面に出さない。サーバーだけで使う
export const APP_SECRET_MODULE_VERSION = "1.0.0";

/** 秘密の元の環境変数の名前（FORMA が置く。人は置かない） */
export const APP_SECRET_ENV = "APP_SECRET";

/** 秘密の元の短さの下限（FORMA が置く値は 32 バイトの乱数で、これより長い） */
export const APP_SECRET_MIN_LENGTH = 32;

/** 用途の名前の形（英小文字で始まる、英小文字・数字・- _ . の 64 字まで） */
export const KEY_PURPOSE_PATTERN = /^[a-z][a-z0-9_.-]{0,63}$/;

const KEY_SALT = "forma-app-secret-v1";

/** 秘密の元が無い・短い（閉じる側に倒した）。値は持たない */
export class AppSecretMissingError extends Error {
  constructor() {
    super(`秘密の元 ${APP_SECRET_ENV} がありません。FORMA の自動準備が置くのを待ってください。`);
    this.name = "AppSecretMissingError";
  }
}

/**
 * 用途の名前から鍵を導く（同じ秘密の元・同じ用途なら同じ鍵、用途が違えば別の鍵）。
 * 秘密の元が無い・短いときは AppSecretMissingError を投げる（閉じる側）。用途の名前の形が違うときも投げる
 */
export function deriveKey(purpose: string, length = 32, env: Record<string, string | undefined> = process.env): Buffer {
  if (!KEY_PURPOSE_PATTERN.test(purpose)) throw new Error("鍵の用途の名前の形が違います。");
  if (!Number.isInteger(length) || length < 16 || length > 64) throw new Error("鍵の長さは 16〜64 バイトです。");
  const secret = env[APP_SECRET_ENV];
  if (typeof secret !== "string" || secret.length < APP_SECRET_MIN_LENGTH) throw new AppSecretMissingError();
  return Buffer.from(hkdfSync("sha256", secret, KEY_SALT, purpose, length));
}

/** 用途の鍵で HMAC-SHA256 を取る（識別子を隠すときなど）。base64url の文字で返す。秘密の元が無いときは投げる（閉じる側） */
export function hmacOf(purpose: string, data: string, env: Record<string, string | undefined> = process.env): string {
  return createHmac("sha256", deriveKey(purpose, 32, env)).update(data, "utf8").digest("base64url");
}
