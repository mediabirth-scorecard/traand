import type { CSSProperties } from "react";
import { cx, STATUS_NAME, type Status } from "../_internal/util";
import styles from "./Lamp.module.css";

export { FOS_LAMP_VERSION } from "./version";
export type { Status } from "../_internal/util";
export { STATUS_NAME } from "../_internal/util";

export const LAMP_STATUSES: readonly Status[] = ["stop", "caution", "done", "idle", "ai"];

/**
 * 5×5 の点のマス目で光る点の番号（左上から右へ 0〜24）。色だけに頼らず、状態ごとに形が違う（第19版）。
 * stop＝×、caution＝△、done＝✓、idle＝中央の1点、ai＝真ん中の段を点が流れる（動きを止めたときは「…」の3点）。
 * 表の中の大きさ（xs 16px・sm 24px）でも、形と色の両方で見分けられる（tests/components/fos-work-parts.test.ts と見本の写真）
 */
export const LAMP_PATTERN: Record<Status, readonly number[]> = {
  stop: [0, 4, 6, 8, 12, 16, 18, 20, 24],
  caution: [7, 11, 13, 15, 16, 17, 18, 19],
  done: [4, 8, 10, 12, 16],
  idle: [12],
  ai: [10, 12, 14],
};

/** 作業中の点が流れる段（真ん中の段。左から右へ）。各点は周期の 40% 光るので、いつも2つ前後が光る（中央の1点の「待ち」と混ざらない） */
export const LAMP_FLOW: readonly number[] = [10, 11, 12, 13, 14];

export type LampSize = "xs" | "sm" | "md" | "lg";

export type LampProps = {
  status?: Status;
  /** 状態の1語（「承認待ち」「止まっている」「済み」）。理由・文の説明は置かない（開いた時だけ） */
  label?: string;
  /** xs＝16px（表の行の中・密な一覧）／sm＝24px（表の状態の列・入力の誤り）／md＝既定／lg＝顔のタイル */
  size?: LampSize;
  /** 読み上げの名前（既定は label、無ければ状態の名前） */
  ariaLabel?: string;
  className?: string;
};

/** 状態を点のマス目で見せるランプ。点は必ず lamp-well（黒い台）の上で光る。緑のランプは作らない */
export function Lamp({ status = "idle", label, size = "md", ariaLabel, className }: LampProps) {
  const lit = new Set(LAMP_PATTERN[status] ?? LAMP_PATTERN.idle);
  const dots = Array.from({ length: 25 }, (_, i) => {
    const on = lit.has(i);
    const k = status === "ai" ? LAMP_FLOW.indexOf(i) : -1;
    // 流れる点：k 番目の点は周期の k/5 から光る（負の遅れで、出た時から流れている）
    const style: CSSProperties | undefined = k >= 0 ? { animationDelay: `calc(var(--dur-matrix) * ${(-(5 - k) / 5).toFixed(1)})` } : undefined;
    return <span key={i} className={cx(styles.dot, on && styles.on, k >= 0 && styles.flow)} style={style} />;
  });
  return (
    <span
      className={cx(styles.lamp, styles[status], size !== "md" && styles[size], className)}
      role="img"
      aria-label={ariaLabel ?? label ?? STATUS_NAME[status]}
      data-fos="Lamp"
      data-status={status}
      data-fos-lamp-size={size}
    >
      <span className={styles.well} aria-hidden="true">
        {dots}
      </span>
      {label ? (
        <span className={styles.label} aria-hidden="true">
          {label}
        </span>
      ) : null}
    </span>
  );
}
