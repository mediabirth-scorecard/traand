import type { ReactNode } from "react";
import styles from "./InlineError.module.css";

export { INLINE_ERROR_VERSION } from "./version";

export type InlineErrorProps = {
  /** 窓口の message（何が起きたか＋どうすればよいか） */
  children: ReactNode;
  className?: string;
};

/** 失敗の1行。押した所のすぐ下に置く。入れた値は呼ぶ側で消さない */
export function InlineError({ children, className }: InlineErrorProps) {
  return (
    <p className={[styles.error, className].filter(Boolean).join(" ")} role="alert">
      {children}
    </p>
  );
}
