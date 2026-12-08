import type { ButtonHTMLAttributes, ReactNode } from "react";
import { fosPrimaryProps } from "../Button/Button";
import { cx } from "../_internal/util";
import styles from "./ActionDisc.module.css";

export { FOS_ACTION_DISC_VERSION } from "./version";

type Native = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "color">;

/**
 * ラベルは動詞で終える2〜5字（「始める」「送る」「止める」）。アイコンだけのときは aria-label が要る。
 * 塗りは ink だけなので、色を選ぶ props は無い。
 */
export type ActionDiscProps =
  | (Native & { size?: "md" | "lg"; icon?: ReactNode; children: ReactNode })
  | (Native & { size?: "md" | "lg"; icon: ReactNode; children?: undefined; "aria-label": string });

/**
 * 顔の画面の大きな丸い主の操作（DS v18 ActionDisc）。1画面に1つ。同じ画面に Button variant="primary" を並べない。
 * 押すと dur-press で 0.96 に沈み、離すと dur-settle・ease-settle で戻る（行き過ぎない）。
 */
export function ActionDisc({ size = "lg", icon, children, className, type = "button", ...rest }: ActionDiscProps) {
  return (
    <button {...rest} type={type} className={cx(styles.disc, styles[size], className)} data-fos="ActionDisc" {...fosPrimaryProps}>
      {icon ? (
        <span className={styles.icon} aria-hidden="true">
          {icon}
        </span>
      ) : null}
      {children ? <span className={styles.label}>{children}</span> : null}
    </button>
  );
}
