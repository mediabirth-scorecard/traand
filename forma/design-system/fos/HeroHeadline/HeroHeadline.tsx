import type { ReactNode } from "react";
import { cx } from "../_internal/util";
import styles from "./HeroHeadline.module.css";

export { FOS_HERO_HEADLINE_VERSION } from "./version";

export type HeroHeadlineProps = {
  /** 1行目（太い）。言いたいこと */
  lead: ReactNode;
  /** 2行目（同じ大きさ・同じ太さで色だけくすませる）。補足の名詞句（「関所を通った分」「今月 · FORMA」）。1行目を言い換えない */
  sub?: ReactNode;
  /** 上に添える英字の小見出し。英字だけの見出し（lang="en"）のときだけ出す（日本語の見出しに英語を重ね書きしない。第19版） */
  en?: string;
  /** ja＝IBM Plex Sans JP 700（既定）／en＝英字だけの見出し（Archivo 800） */
  lang?: "ja" | "en";
  /** lg＝hero-head 32/44（1画面に1つ）／md＝title 24/34／sm＝heading 18/28 */
  size?: "lg" | "md" | "sm";
  /** 既定 h2 */
  as?: "h1" | "h2" | "h3" | "span";
  className?: string;
};

/**
 * 顔の画面の二段の見出し（DS v18 HeroHeadline）。2行目は置いた面のくすんだ色（土の地では on-earth-muted、深い地では on-earth-deep-muted）。
 * 深い地の2行目（3.4:1）は md 以上だけ。sm では自動で on-earth-deep。業務の画面では使わない（題は title の段）。
 */
export function HeroHeadline({ lead, sub, en, lang = "ja", size = "lg", as: Tag = "h2", className }: HeroHeadlineProps) {
  return (
    <Tag className={cx(styles.head, styles[size], lang === "en" && styles.en, className)} data-fos="HeroHeadline" data-fos-size={size}>
      {en && lang === "en" ? <span className={styles.kicker}>{en}</span> : null}
      <span className={styles.lead}>{lead}</span>
      {sub ? <span className={styles.sub}>{sub}</span> : null}
    </Tag>
  );
}
