"use client";

import { useSyncExternalStore } from "react";
import { LOGIN_PATH, loginErrorMessage, startLogin } from "./login-error";

// ログインの画面の、見た目の無いフック（FORMA のひな形。FORMA のカード LOOK-ZERO-E）。見た目（JSX・CSS・デザインシステムの部品）はここに置かない。
// 純粋な関数と LOGIN_PATH は react を読まない login-error.ts にある（Server Component からはそちらを読む）

// # の後ろはサーバーに届かないので、画面で住所を読み、# が変わったら読み直す
function subscribeHash(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

/** 入れなかった理由の1行（無ければ null）。サーバーで描くときはいつも null（# の後ろが分からないため） */
export function useLoginErrorMessage(): string | null {
  return useSyncExternalStore(
    subscribeHash,
    () => loginErrorMessage(window.location.search, window.location.hash),
    () => null,
  );
}

/** ログインの画面の見た目の無い道：移る先（href）・始める（start）・入れなかった理由（error）。見た目は画面の側で自由に組む */
export function useLoginAction(): { href: string; start: () => void; error: string | null } {
  // start は引数を取らない（onClick={start} で押した印がそのまま渡っても、移る先は変わらない）
  return { href: LOGIN_PATH, start: () => startLogin(), error: useLoginErrorMessage() };
}
