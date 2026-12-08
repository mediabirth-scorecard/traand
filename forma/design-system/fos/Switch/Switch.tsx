"use client";

import { useId, useState } from "react";
import { cx } from "../_internal/util";
import styles from "./Switch.module.css";

export { FOS_SWITCH_VERSION } from "./version";

export type SwitchProps = {
  /** 名前（名詞。「メールで受け取る」）。左に置き、押せる所に含める */
  label: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (on: boolean) => void;
  /** 入り・切りの言葉（既定「入り」「切り」）。右に label の段で出す。色だけで違いを出さない */
  state?: [on: string, off: string];
  disabled?: boolean;
  /** 渡すと、フォームに "on" / "off" を送る隠しの input を置く（保存して効く設定） */
  name?: string;
  className?: string;
};

/**
 * 業務用の小さな入れ切り（第19版に足す案：画面の型の設計 D2）。設定の画面の行に置く。role="switch"。
 * 入りは ink の溝に on-ink のつまみ、切りは surface-sunk の溝に line-strong の縁。押せる高さは 44px。
 * 顔の画面と手で触る画面のすぐ効く入れ切りは TactileToggle。確かめの窓を出す操作には使わない。
 */
export function Switch({ label, checked, defaultChecked = false, onChange, state = ["入り", "切り"], disabled = false, name, className }: SwitchProps) {
  const [inner, setInner] = useState(defaultChecked);
  const on = checked ?? inner;
  const base = `fos-switch-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const labelId = `${base}-label`;
  const flip = () => {
    if (disabled) return;
    if (checked === undefined) setInner(!on);
    onChange?.(!on);
  };
  return (
    <span className={cx(styles.row, disabled && styles.disabled, className)} data-fos="Switch">
      {/* button は label で名前を付けられる要素なので、名前を押しても入れ切りできる */}
      <label id={labelId} htmlFor={base} className={styles.label}>
        {label}
      </label>
      <button
        id={base}
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={labelId}
        disabled={disabled}
        onClick={flip}
        className={cx(styles.switch, on && styles.on)}
      >
        <span className={styles.track} aria-hidden="true">
          <span className={styles.thumb} />
        </span>
        <span className={styles.state} aria-hidden="true">
          {on ? state[0] : state[1]}
        </span>
      </button>
      {name ? <input type="hidden" name={name} value={on ? "on" : "off"} /> : null}
    </span>
  );
}
