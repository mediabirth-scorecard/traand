import Link from "next/link";
import styles from "./NowLine.module.css";

export { NOW_LINE_VERSION } from "./version";

export type NowLineNext = {
  /** 動詞から始める1行（例：「答える：どんなものを作りたいですか」） */
  label: string;
  /** 押す先。この画面の中で済むとき（例：名前を入れて作る）は null で、言葉だけを出す */
  href: string | null;
};

export type NowLineProps = {
  /** いま：何が起きているか（使う人の言葉で1行） */
  now: string;
  /** 次にあなたがすること（押す所）。ないときは「なし」 */
  next: NowLineNext | null;
  /** 待っていること（あなたがすることはない物）。ないときは「なし」 */
  waiting: string | null;
  className?: string;
};

/**
 * いまの1行（docs/decisions.md「最初の体験を1本道にする（10/15）」5）。どの画面も中身の一番上に置く：
 * 「いま：〜」「次にあなたがすること：〜（ボタン）」「待っていること：〜」。工場の言葉（工程・成果物・提出・担当）は入れない。
 * 高さは決まっていて、読み込みの前後でずれない（読み込み中は NowLineSkeleton）
 */
export function NowLine({ now, next, waiting, className }: NowLineProps) {
  return (
    <section className={[styles.line, className].filter(Boolean).join(" ")} aria-label="いまの様子">
      <p className={styles.item}>
        <span className={styles.key}>いま</span>
        <span className={styles.value}>{now}</span>
      </p>
      <p className={styles.item}>
        <span className={styles.key}>次にあなたがすること</span>
        {next?.href ? (
          <Link href={next.href} className={styles.next}>
            {next.label}
          </Link>
        ) : next ? (
          <span className={styles.value}>{next.label}</span>
        ) : (
          <span className={styles.none}>なし</span>
        )}
      </p>
      <p className={styles.item}>
        <span className={styles.key}>待っていること</span>
        <span className={waiting ? styles.value : styles.none}>{waiting ?? "なし"}</span>
      </p>
    </section>
  );
}

/** 読み込み中のいまの1行（同じ高さで場所を取り、300ms たってから薄く出す） */
export function NowLineSkeleton({ className }: { className?: string }) {
  return <div className={[styles.line, styles.skeleton, className].filter(Boolean).join(" ")} aria-busy="true" aria-label="読み込んでいます" />;
}
