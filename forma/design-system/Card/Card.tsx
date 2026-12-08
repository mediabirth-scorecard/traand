import type { ReactNode } from "react";
import styles from "./Card.module.css";

export { CARD_VERSION } from "./version";

export type CardProps = {
  /** 欄の見出し（1行）。ないときは見出しを出さない */
  title?: string;
  /** 見出しの横の数 */
  count?: number;
  /** 見出しの右端に置く押す所（1つまで） */
  action?: ReactNode;
  /** 見出しの段（既定 2） */
  headingLevel?: 2 | 3;
  /** 中の余白を詰める（行の一覧を入れるとき） */
  flush?: boolean;
  children: ReactNode;
  className?: string;
};

/** カード（面）。見出し・数・右端の押す所の置き場を持つ。説明の文は置かない（T34） */
export function Card({ title, count, action, headingLevel = 2, flush = false, children, className }: CardProps) {
  const H = headingLevel === 3 ? "h3" : "h2";
  const cls = [styles.card, flush ? styles.flush : undefined, className].filter(Boolean).join(" ");
  return (
    <section className={cls} aria-label={title}>
      {title || action ? (
        <div className={styles.head}>
          {title ? (
            <H className={styles.title}>
              {title}
              {count !== undefined ? <span className={styles.count}>{count}</span> : null}
            </H>
          ) : (
            <span />
          )}
          {action ?? null}
        </div>
      ) : null}
      {children}
    </section>
  );
}
