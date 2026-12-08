import { Children, type ReactNode } from "react";
import { cx } from "../_internal/util";
import styles from "./LineBadge.module.css";

export { FOS_LINE_BADGE_VERSION } from "./version";

export type LineNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type LineBadgeState = "done" | "current" | "wait" | "stop" | "todo";

/** ラインの名前（用語集のとおり。第19版）。7 は自社の「FOF接続」。受託は lineName(7, "contract") の「納品」 */
export const LINE_NAMES: Record<LineNumber, string> = {
  1: "事業定義",
  2: "基盤設計",
  3: "体験設計",
  4: "実装",
  5: "検査",
  6: "ローンチ",
  7: "FOF接続",
};

/** プロダクトの種類（自社 own・受託 contract）でラインの名前を出す。7本目は自社「FOF接続」、受託「納品」 */
export function lineName(n: LineNumber, kind: "own" | "contract" = "own"): string {
  return n === 7 && kind === "contract" ? "納品" : LINE_NAMES[n];
}

export const LINE_BADGE_STATE_NAME: Record<LineBadgeState, string> = {
  done: "済み",
  current: "作業中",
  wait: "関所待ち",
  stop: "止まっている",
  todo: "まだ",
};

export type LineBadgeProps = {
  n: LineNumber;
  /** ラインの名前（用語集の言葉。LINE_NAMES） */
  name?: string;
  state?: LineBadgeState;
  /** 関所（外側にもう1本の輪） */
  gate?: boolean;
  size?: "md" | "sm";
  className?: string;
};

/** 読み上げ：「ライン3 体験設計 作業中」「関所3 関所待ち」 */
export function lineBadgeSpoken({ n, name, state = "todo", gate }: Pick<LineBadgeProps, "n" | "name" | "state" | "gate">): string {
  return `${gate ? "関所" : "ライン"}${n}${name ? ` ${name}` : ""} ${LINE_BADGE_STATE_NAME[state]}`;
}

/** FORMA の7つのラインと関所の番号の丸い印（DS v18 LineBadge）。色の面は1つの並びに1つか2つまで */
export function LineBadge({ n, name, state = "todo", gate = false, size = "md", className }: LineBadgeProps) {
  return (
    <span
      className={cx(styles.badge, styles[state], gate && styles.gate, size === "sm" && styles.sm, className)}
      role="img"
      aria-label={lineBadgeSpoken({ n, name, state, gate })}
      data-fos="LineBadge"
    >
      <span className={styles.mark} aria-hidden="true">
        {n}
      </span>
      {name ? (
        <span className={styles.name} aria-hidden="true">
          {name}
        </span>
      ) : null}
    </span>
  );
}

/** LineBadge を細い線の上に並べる（role="list"） */
export function LineBadgeTrack({ children, ariaLabel }: { children?: ReactNode; ariaLabel?: string }) {
  return (
    <div className={styles.track} role="list" aria-label={ariaLabel}>
      {Children.map(children, (c) => (
        <div role="listitem" className={styles.item}>
          {c}
        </div>
      ))}
    </div>
  );
}
