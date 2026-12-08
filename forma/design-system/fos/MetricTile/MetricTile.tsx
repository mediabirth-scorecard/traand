import type { ReactNode } from "react";
import { BigNumber } from "../BigNumber/BigNumber";
import { HeroHeadline } from "../HeroHeadline/HeroHeadline";
import { isSignalTone, toneClassName, type BlockTone } from "../_internal/tone";
import { cx, formatNumber } from "../_internal/util";
import styles from "./MetricTile.module.css";

export { FOS_METRIC_TILE_VERSION } from "./version";

export type MetricTileProps = {
  value: number;
  unit?: string;
  /** 太い1行目（名詞で数語） */
  title: string;
  /** くすんだ2行目 */
  sub?: string;
  en?: string;
  /** 右上の小さな番号（「(01)」）。並びの順だけを示し、意味を持たせない */
  index?: string;
  /** 土の地・差し色・地の面。差し色のタイルは1画面に2枚まで。green も oxblood もデータの面で、状態を示さない */
  tone?: BlockTone;
  /** xl＝num-xl 88（既定）／giant＝num-giant 160（1画面に1つ） */
  size?: "xl" | "giant";
  dial?: boolean;
  /** 下の小さい補足（body-sm） */
  children?: ReactNode;
  className?: string;
};

/**
 * 極大の数字を1つだけ主役にしたタイル（DS v18 MetricTile）。2〜4枚を space-2 の間でぎっしり並べる。
 * 状態（止まり・注意・済み・作業中）を色で示すタイルではない（状態は StopPanel・StatusBand・Lamp）。業務の画面では使わない（件数はタブの横の数字、0件は EmptyState の1行。第19版）。
 */
export function MetricTile({ value, unit, title, sub, en, index, tone = "surface", size = "xl", dial = true, children, className }: MetricTileProps) {
  return (
    <div
      role="group"
      className={cx(styles.tile, toneClassName(tone), size === "giant" && styles.giant, className)}
      aria-label={[title, sub, `${formatNumber(value)}${unit ?? ""}`].filter(Boolean).join(" ")}
      data-fos="MetricTile"
      data-fos-signal={isSignalTone(tone) ? tone : undefined}
    >
      <div className={styles.head} aria-hidden="true">
        <HeroHeadline as="span" size="sm" lead={title} sub={sub} en={en} />
        {index ? <span className={styles.index}>{index}</span> : null}
      </div>
      <div className={styles.num} aria-hidden="true">
        <BigNumber screen="face" value={value} unit={unit} size={size === "giant" ? "giant" : "xl"} dial={dial} />
      </div>
      {children ? <div className={styles.foot}>{children}</div> : null}
    </div>
  );
}
