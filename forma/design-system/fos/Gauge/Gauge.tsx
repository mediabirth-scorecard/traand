import type { CSSProperties } from "react";
import { cx, formatNumber, type FaceScreen } from "../_internal/util";
import styles from "./Gauge.module.css";

export { FOS_GAUGE_VERSION } from "./version";

export type GaugeProps = {
  /** 顔の画面だけで使う印（第19版。型で必須。顔の画面のファイル（rules.ts の FACE_SCREEN_FILES）の外で使うと tests/components/fos-face-only.test.ts が止める）。業務の画面の上限は数字と言葉で（「上限 3,000円のうち 1,240円」） */
  screen: FaceScreen;
  /** 使った量 */
  value: number;
  /** 上限（上限の無い量には使わない） */
  max: number;
  /** 単位（「円」「回」） */
  unit?: string;
  /** 名詞（「上限」「今月の費用」） */
  label?: string;
  /** 英字の小見出し。label が無いときだけ出す（日本語と英語の重ね書きをしない。第19版） */
  en?: string;
  /** これを超えると弧が caution-ink（既定 0.8）。上限に届くと stop-ink */
  warnAt?: number;
  className?: string;
};

const START = -135;
const SWEEP = 270;
const C = 100;
const R = 78;

function polar(r: number, deg: number): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/** 弧の色：上限に届くと stop、warnAt 以上で caution、それより下は無し（ink） */
export function gaugeTone(value: number, max: number, warnAt = 0.8): "stop" | "caution" | null {
  const m = max > 0 ? max : 1;
  const v = Math.max(0, value);
  if (v >= m) return "stop";
  if (v / m >= warnAt) return "caution";
  return null;
}

/** 読み上げ：「上限 3,000円 のうち 1,240円、41%」。部品の aria-valuetext は名前（label）を除いた形（名前は aria-label で1回だけ読む） */
export function gaugeSpoken({ value, max, unit = "", label }: Pick<GaugeProps, "value" | "max" | "unit" | "label">): string {
  const m = max > 0 ? max : 1;
  const pct = Math.round((Math.max(0, value) / m) * 100);
  return `${label ? `${label} ` : ""}${formatNumber(max)}${unit} のうち ${formatNumber(value)}${unit}、${pct}%`;
}

const ARC = (() => {
  const [sx, sy] = polar(R, START);
  const [ex, ey] = polar(R, START + SWEEP);
  return `M${round(sx)} ${round(sy)} A${R} ${R} 0 1 1 ${round(ex)} ${round(ey)}`;
})();
const ARC_LENGTH = round((2 * Math.PI * R * SWEEP) / 360);
const TICKS = Array.from({ length: 51 }, (_, i) => {
  const major = i % 10 === 0;
  const deg = START + (SWEEP * i) / 50;
  const [x1, y1] = polar(94, deg);
  const [x2, y2] = polar(major ? 84 : 89, deg);
  return { i, major, x1: round(x1), y1: round(y1), x2: round(x2), y2: round(y2) };
});
const [KNOB_X, KNOB_Y] = polar(R, START);

/** 上限に対してどれだけ使ったかを、目盛りの付いた 270 度の弧で見せる計器（DS v18 Gauge）。role="meter" */
export function Gauge({ screen, value, max, unit, label, en, warnAt = 0.8, className }: GaugeProps) {
  const m = max > 0 ? max : 1;
  const v = Math.max(0, value);
  const ratio = Math.min(v / m, 1);
  const tone = gaugeTone(v, m, warnAt);
  const pct = Math.round((v / m) * 100);
  const vars = { "--len": ARC_LENGTH, "--off": round(ARC_LENGTH * (1 - ratio)), "--deg": `${round(SWEEP * ratio)}deg` } as CSSProperties;
  return (
    <div
      className={cx(styles.gauge, tone && styles[tone], className)}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={v}
      aria-valuetext={gaugeSpoken({ value: v, max, unit })}
      aria-label={label ?? "上限"}
      data-fos="Gauge"
      data-fos-screen={screen}
      style={vars}
    >
      <svg viewBox="0 0 200 190" aria-hidden="true" focusable="false">
        {TICKS.map((t) => (
          <line key={t.i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} className={cx(styles.tick, t.major && styles.major)} />
        ))}
        <path d={ARC} className={styles.track} />
        <path d={ARC} className={styles.fill} strokeDasharray={ARC_LENGTH} />
        <g className={styles.arm}>
          <circle cx={round(KNOB_X)} cy={round(KNOB_Y)} r={8} className={styles.knob} />
        </g>
      </svg>
      <div className={styles.center} aria-hidden="true">
        {en && !label ? <span className={styles.en}>{en}</span> : null}
        <span className={styles.value}>
          {formatNumber(v)}
          {unit ? <span className={styles.unit}>{unit}</span> : null}
        </span>
        <span className={styles.of}>
          {label ? `${label} ` : ""}
          <span className={styles.num}>{formatNumber(max)}</span>
          {unit ?? ""}
        </span>
      </div>
      <div className={styles.pct} aria-hidden="true">
        {pct}%
      </div>
    </div>
  );
}
