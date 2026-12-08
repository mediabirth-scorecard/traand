import type { ReactNode } from "react";
import styles from "./Empty.module.css";

export { EMPTY_VERSION } from "./version";

export type EmptyProps = {
  /** 1行のラベル（例：まだありません） */
  label: string;
  /** 次に押す所（1つまで） */
  action?: ReactNode;
  /** 小さな札の中など、枠を引かずに1行で置く（1.1.0） */
  plain?: boolean;
  className?: string;
};

/** 空のとき。1行のラベルと、次に押す所1つだけ。説明の文は置かない */
export function Empty({ label, action, plain = false, className }: EmptyProps) {
  return (
    <div className={[styles.empty, plain ? styles.plain : null, className].filter(Boolean).join(" ")}>
      <p className={styles.label}>{label}</p>
      {action ?? null}
    </div>
  );
}
