// FOS の部品で共通に使う小さな道具。部品の外には出さない（components/fos/index.ts から export しない物もある）。
// 読み込みは相対パスだけにする（ひな形ではこのフォルダが forma/design-system/fos/ に写るため）。

/** class の名前をつなぐ（偽の値は捨てる） */
export function cx(...names: Array<string | false | null | undefined>): string {
  return names.filter(Boolean).join(" ");
}

/** 数を日本の書き方（1,240）にする。数でなければそのまま文字にする */
export function formatNumber(n: number | string): string {
  return typeof n === "number" ? n.toLocaleString("ja-JP") : String(n);
}

/** 秒を mm:ss にする（AiWorking の経った時間） */
export function mmss(sec: number | undefined): string {
  const s = Math.max(0, Math.floor(sec ?? 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m < 10 ? "0" : ""}${m}:${r < 10 ? "0" : ""}${r}`;
}

/** 値を下限と上限の間に収める */
export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/**
 * 顔の画面の印（第19版）。BigNumber・Gauge・StatusBand・StopPanel は顔の画面（ホーム・プロダクトの最初・お客様のポータル）だけで、
 * 1画面に1つ。使う側は screen="face" を必ず書く（型で必須。業務の画面の件数はタブの横の小さな数字、0件は EmptyState の1行）。
 * 描いた物には data-fos-screen="face" が付き、auditFosMarkup（rules.ts）が業務の画面に置いた物を止める
 */
export type FaceScreen = "face";

/** 状態（DS v18 の Status）。stop＝止まり・caution＝注意・done＝済み・ai＝作業中・idle＝待ち */
export type Status = "stop" | "caution" | "done" | "ai" | "idle";

/** 状態の名前（読み上げと、名前を渡さなかったときの言葉）。用語集の言葉で1語（第19版。理由は開いた時だけ） */
export const STATUS_NAME: Record<Status, string> = {
  stop: "止まっている",
  caution: "注意",
  done: "済み",
  idle: "待ち",
  ai: "作業中",
};
