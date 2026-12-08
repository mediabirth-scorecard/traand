"use client";

import { useId, useState, type ReactNode } from "react";
import { cx } from "../_internal/util";
import styles from "./TactileToggle.module.css";

export { FOS_TACTILE_TOGGLE_VERSION } from "./version";

export type TactileToggleProps = {
  /** 名前（下に label の大きさで。wide では中に） */
  label: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (on: boolean) => void;
  /** 印。入りと切りで形を変える（色だけで違いを出さない）。関数なら on を受け取る */
  icon?: ReactNode | ((on: boolean) => ReactNode);
  /** 名前を中に入れた長丸（176px 以上） */
  wide?: boolean;
  /** wide の入り・切りの言葉（["入り","切り"]） */
  state?: [on: string, off: string];
  disabled?: boolean;
  className?: string;
};

/** 既定の印：輪＝切り、輪の中の点＝入り（FOS の形） */
function Glyph({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none">
      <circle cx={12} cy={12} r={7.5} stroke="currentColor" strokeWidth={2} />
      {on ? <circle cx={12} cy={12} r={3.5} fill="currentColor" /> : null}
    </svg>
  );
}

/**
 * 押して入れ切りする丸（DS v18 TactileToggle）。顔の画面と手で触る画面の、押したらすぐ効く入れ切り。role="switch"。
 * フォームの中の同意・保存して効く設定には使わない（業務の画面は Switch）。確かめの窓を出す操作にも使わない。
 */
export function TactileToggle({ label, checked, defaultChecked = false, onChange, icon, wide = false, state, disabled = false, className }: TactileToggleProps) {
  const [inner, setInner] = useState(defaultChecked);
  const on = checked ?? inner;
  const capId = `fos-tt-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const flip = () => {
    if (disabled) return;
    if (checked === undefined) setInner(!on);
    onChange?.(!on);
  };
  const mark = icon ? (typeof icon === "function" ? icon(on) : icon) : <Glyph on={on} />;

  if (wide) {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={disabled}
        onClick={flip}
        className={cx(styles.toggle, styles.wide, on && styles.on, className)}
        data-fos="TactileToggle"
      >
        <span className={styles.disc} aria-hidden="true">
          {mark}
        </span>
        <span className={styles.text}>
          <span className={styles.name}>{label}</span>
          {state ? (
            <span className={styles.state} aria-hidden="true">
              {on ? state[0] : state[1]}
            </span>
          ) : null}
        </span>
      </button>
    );
  }

  return (
    <span className={cx(styles.wrap, className)} data-fos="TactileToggle">
      <button type="button" role="switch" aria-checked={on} aria-labelledby={capId} disabled={disabled} onClick={flip} className={cx(styles.toggle, on && styles.on)}>
        <span className={styles.disc} aria-hidden="true">
          {mark}
        </span>
      </button>
      <span id={capId} className={styles.cap}>
        {label}
      </span>
    </span>
  );
}
