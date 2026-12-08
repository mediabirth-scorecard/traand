"use client";

import { Notice } from "@/forma/design-system/fos/Notice";
import { useLoginErrorMessage } from "./use-login";

// 入れなかった理由の1行（FORMA の #1062）。# の後ろはサーバーに届かないので、画面で住所を読む（サーバーで描くときは何も出さない）。
// 理由があるときは FOS の Notice の stop（頭に Lamp と role="alert"。色の面は使わない）。無いときは、だれが入れるかの1行。
// 住所を読む道は見た目の無いフック useLoginErrorMessage（use-login.ts）。ここは見た目だけ

// 理由が無いときに出す、だれが入れるかの1行
export const LOGIN_WHO = "社内のアカウントで入ってください";

export function LoginErrorLine() {
  const message = useLoginErrorMessage();
  return message ? <Notice status="stop">{message}</Notice> : <p>{LOGIN_WHO}</p>;
}
