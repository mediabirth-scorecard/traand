import styles from "./Skeleton.module.css";

export { SKELETON_VERSION } from "./version";

/** line：1行（文字の高さ）／card：カード1枚／title：画面の見出し */
export type SkeletonShape = "line" | "card" | "title";

export type SkeletonProps = {
  shape?: SkeletonShape;
  /** 並べる数（既定 1） */
  count?: number;
  className?: string;
};

/**
 * 読み込み中の骨組み。300ms たってから出す（それより早く済む読み込みでは何も見えない。T66「間」）。
 * くるくる回る印は使わない。来る物と同じ形・高さで場所を先に取り、読み込みの前後でずれないようにする
 */
export function Skeleton({ shape = "card", count = 1, className }: SkeletonProps) {
  return (
    <div className={[styles.group, className].filter(Boolean).join(" ")} aria-busy="true" aria-label="読み込んでいます">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={`${styles.block} ${styles[shape]}`} />
      ))}
    </div>
  );
}
