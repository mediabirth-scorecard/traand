import styles from "./Lamp.module.css";

export { LAMP_VERSION } from "./version";

/** ランプが示す状態（docs/design/README.md の信号灯の4つ）。 */
export const LAMP_STATES = ["working", "waiting", "stopped", "shipped"] as const;
export type LampState = (typeof LAMP_STATES)[number];

/**
 * 状態ごとの言葉と色（FORMA 4.0、棚66）。状態は言葉の色だけで見せ、丸などの印は付けない（docs/design/mihon/README.md）。
 * 色を付けるのは「人が動く番」（halt）と「止まっている」（danger）と「済み」（ok）だけ。作業中は墨。点滅・脈打つ動きはやめた。
 */
export const lampSpecs = {
  working: { label: "作業中", color: "ink", motion: "none" },
  waiting: { label: "承認待ち", color: "halt", motion: "none" },
  stopped: { label: "停止", color: "danger", motion: "none" },
  shipped: { label: "出荷済み", color: "ok", motion: "none" },
} as const satisfies Record<LampState, { label: string; color: string; motion: string }>;

/** ランプに添える言葉。label を渡したらそれを使う（空なら状態の言葉）。 */
export function lampLabel(state: LampState, label?: string): string {
  const custom = label?.trim();
  return custom ? custom : lampSpecs[state].label;
}

export type LampProps = {
  state: LampState;
  /** 添える言葉を変えるとき（例：「止まっている」）。省くと状態の言葉 */
  label?: string;
  /** plain と badge は同じ見た目（4.0 で面に乗せるのをやめた。使っている画面が外すまで残す） */
  appearance?: "plain" | "badge";
  className?: string;
};

/** 状態のランプ。言葉に状態の色を付けて伝える。 */
export function Lamp({ state, label, appearance = "plain", className }: LampProps) {
  const cls = [styles.lamp, appearance === "badge" ? styles.badge : undefined, className].filter(Boolean).join(" ");
  return (
    <span className={cls} data-state={state} data-motion={lampSpecs[state].motion}>
      <span className={styles.label}>{lampLabel(state, label)}</span>
    </span>
  );
}
