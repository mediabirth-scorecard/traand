"use client";

import { useId, useState, type KeyboardEvent, type PointerEvent } from "react";
import { clamp, cx, formatNumber } from "../_internal/util";
import styles from "./TactileSlider.module.css";

export { FOS_TACTILE_SLIDER_VERSION } from "./version";

export type TactileSliderProps = {
  /** 名前（label の大きさで下に） */
  label: string;
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  /** 単位（「%」）。値は必ず数字でも出す */
  unit?: string;
  /** vertical＝縦 72×176（既定）／horizontal＝横 240×56 */
  orientation?: "vertical" | "horizontal";
  onChange?: (v: number) => void;
  disabled?: boolean;
  className?: string;
};

/** 目に合わせて丸め、端に収める */
export function snapValue(v: number, min: number, max: number, step: number): number {
  const s = step > 0 ? step : 1;
  const snapped = Math.round((clamp(v, min, max) - min) / s) * s + min;
  return Number(clamp(snapped, min, max).toFixed(6));
}

/** キーで変えた後の値。↑→ で1目、↓← で戻す、PageUp/PageDown で10目、Home/End で端。動かないキーなら null */
export function sliderKeyValue(key: string, value: number, min: number, max: number, step: number): number | null {
  const big = step * 10;
  let v: number;
  if (key === "ArrowUp" || key === "ArrowRight") v = value + step;
  else if (key === "ArrowDown" || key === "ArrowLeft") v = value - step;
  else if (key === "PageUp") v = value + big;
  else if (key === "PageDown") v = value - big;
  else if (key === "Home") v = min;
  else if (key === "End") v = max;
  else return null;
  return snapValue(v, min, max, step);
}

/**
 * 長丸のつまみ（DS v18 TactileSlider）。すぐ効く量の調整。長丸の中を下（横では左）から ink で満たす。role="slider"。
 * 正確な数を入れる所は Field numeric。値は下に num-md の等幅で必ず出す。
 */
export function TactileSlider({ label, value, defaultValue, min = 0, max = 100, step = 1, unit, orientation = "vertical", onChange, disabled = false, className }: TactileSliderProps) {
  const [inner, setInner] = useState(() => snapValue(defaultValue ?? min + (max - min) / 2, min, max, step));
  const [drag, setDrag] = useState(false);
  const current = value ?? inner;
  const capId = `fos-ts-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const vertical = orientation !== "horizontal";

  const set = (v: number) => {
    const next = snapValue(v, min, max, step);
    if (next === current) return;
    if (value === undefined) setInner(next);
    onChange?.(next);
  };

  const fromPointer = (e: PointerEvent<HTMLSpanElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const t = vertical ? (r.bottom - e.clientY) / r.height : (e.clientX - r.left) / r.width;
    set(min + clamp(t, 0, 1) * (max - min));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLSpanElement>) => {
    const next = sliderKeyValue(e.key, current, min, max, step);
    if (next === null) return;
    e.preventDefault();
    set(next);
  };

  const pct = max > min ? ((current - min) / (max - min)) * 100 : 0;
  const text = `${formatNumber(current)}${unit ?? ""}`;

  return (
    <span className={cx(styles.wrap, !vertical && styles.wrapH, className)} data-fos="TactileSlider">
      <span
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={current}
        aria-valuetext={text}
        aria-orientation={vertical ? "vertical" : "horizontal"}
        aria-labelledby={capId}
        aria-disabled={disabled || undefined}
        className={cx(styles.slider, !vertical && styles.horizontal, drag && styles.drag)}
        onKeyDown={disabled ? undefined : onKeyDown}
        onPointerDown={
          disabled
            ? undefined
            : (e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDrag(true);
                fromPointer(e);
              }
        }
        onPointerMove={(e) => {
          if (drag) fromPointer(e);
        }}
        onPointerUp={() => setDrag(false)}
        onPointerCancel={() => setDrag(false)}
      >
        <span className={styles.fill} style={vertical ? { height: `${pct}%` } : { width: `${pct}%` }} />
      </span>
      <span className={styles.meta}>
        <span className={styles.value} aria-hidden="true">
          {formatNumber(current)}
          {unit ? <span className={styles.unit}>{unit}</span> : null}
        </span>
        <span id={capId} className={styles.cap}>
          {label}
        </span>
      </span>
    </span>
  );
}
