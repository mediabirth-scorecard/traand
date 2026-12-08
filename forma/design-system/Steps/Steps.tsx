import type { ReactNode } from "react";
import styles from "./Steps.module.css";

export { STEPS_VERSION } from "./version";

export const STEP_STATES = ["done", "current", "todo"] as const;
export type StepState = (typeof STEP_STATES)[number];

export type StepItem = {
  key: string;
  /** 1行のラベル */
  label: string;
  state: StepState;
  /** その段で押す所（今の段だけに置く） */
  action?: ReactNode;
};

const STATE_WORDS: Record<StepState, string> = { done: "済み", current: "いま", todo: "これから" };

/** 番号つきの手順（つなぐ手順・用意の段など）。進み具合の帯（前の ProgressBand）は PR-16 で消した */
export function Steps({ steps, label = "手順", className }: { steps: readonly StepItem[]; label?: string; className?: string }) {
  return (
    <ol className={[styles.steps, className].filter(Boolean).join(" ")} aria-label={label}>
      {steps.map((s, i) => (
        <li key={s.key} className={styles.step} data-state={s.state} aria-current={s.state === "current" ? "step" : undefined}>
          <span className={styles.no} aria-hidden="true">
            {s.state === "done" ? "✓" : i + 1}
          </span>
          <span className={styles.label}>
            {s.label}
            <span className={styles.srOnly}>（{STATE_WORDS[s.state]}）</span>
          </span>
          {s.action ? <span className={styles.action}>{s.action}</span> : null}
        </li>
      ))}
    </ol>
  );
}
