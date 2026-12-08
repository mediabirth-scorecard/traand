import type { ReactNode } from "react";
import styles from "./Chip.module.css";

export { CHIP_VERSION } from "./version";

/** neutral：灰の札／brand：選んでいる物・今いる所（ミントは主・今・進みだけ）／id：記号（等幅） */
export type ChipTone = "neutral" | "brand" | "id";

export type ChipProps = {
  tone?: ChipTone;
  children: ReactNode;
  className?: string;
};

/** 小さな札（種類・記号・ほか n件 など1語）。状態は札でなく Lamp で見せる */
export function Chip({ tone = "neutral", children, className }: ChipProps) {
  return <span className={[styles.chip, styles[tone], className].filter(Boolean).join(" ")}>{children}</span>;
}
