"use client";

import { AppShell, StateSlot } from "@/forma/design-system/fos/layout";
import type { ClientErrorBoundary } from "./client-error";
import { useErrorReport } from "./use-error-report";

// 基本モジュール「見張り」（FORMA の倉庫から取り込んだもの。書き換えない）。
// プロダクトのエラーの画面（app/error.tsx・app/global-error.tsx）。英語の既定の画面の代わりに、
// 何が起きたか（題）＋どうすればよいか（1行）＋エラーの番号＋「もう一度読み込む」「ホームへ戻る」を出す。
// 形は FOS デザインシステム第18版の画面の型：AppShell public の中の StateSlot page（誤り）。業務の画面で、色の面は使わない（Lamp stop だけ）。
// 受け止めた失敗は伏せた形で窓口 /api/client-errors に送り、サーバーの記録に番号で引ける1行を残す（FORMA の棚56。client-route.ts）。
// 送る道（番号を決めて送るフック useErrorReport）は見た目の無い use-error-report.ts にある（FORMA のカード LOOK-ZERO-E）。ここは見た目だけ

export const ERROR_TEXT = {
  title: "画面を開けませんでした",
  what: "この画面を描く途中で問題が起きました。",
  todo: "もう一度読み込んでください。続くときは、エラーの番号を管理者に知らせてください。",
} as const;

// 前からの呼び方（error-screen から useErrorReport を読む）も続けて使えるようにする
export { useErrorReport };

/** 枠の上の帯に出すプロダクトの名前（app/error.tsx・app/global-error.tsx が渡す。渡さない前の画面では「ホーム」） */
export type ErrorScreenProduct = { name: string; href: string };

/**
 * エラーの画面の形（画面の型：AppShell public ＋ StateSlot page の誤り）。
 * ホームへは、わざと画面を丸ごと読み直して戻る（reload。next/link の Link にしない）。Next.js のエラーの画面は画面の道が変わったときだけ消えるので、
 * ホーム（/）で起きたエラーから Link で / へ行くと、同じ道なのでエラーの画面が出たままになる。外枠のエラー（global-error）では、
 * 画面の中の動き（ルーター）そのものが壊れていることもある。丸ごと読み直せば、どこで起きたエラーでも必ずまっさらな画面に戻れる
 */
export function ErrorScreen({ code, reset, product }: { code: string; reset: () => void; product?: ErrorScreenProduct }) {
  return (
    <AppShell variant="public" product={product ?? { name: "ホーム", href: "/" }}>
      <StateSlot
        page
        skeleton={{ facts: 2 }}
        state={{
          kind: "error",
          message: ERROR_TEXT.title,
          // 何が起きたかは題が言うので、題の下はどうすればよいかの1文だけ（説明の段落にしない）
          detail: ERROR_TEXT.todo,
          code,
          codeLabel: "エラーの番号",
          retry: () => reset(),
          retryLabel: "もう一度読み込む",
          next: { label: "ホームへ戻る", href: "/", reload: true },
        }}
      >
        {() => null}
      </StateSlot>
    </AppShell>
  );
}

/** app/error.tsx・app/global-error.tsx から使う：番号を決めて送り、エラーの画面を出す */
export function ReportedErrorScreen({
  error,
  reset,
  boundary,
  product,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  boundary: ClientErrorBoundary;
  product?: ErrorScreenProduct;
}) {
  const code = useErrorReport(error, boundary);
  return <ErrorScreen code={code} reset={reset} product={product} />;
}
