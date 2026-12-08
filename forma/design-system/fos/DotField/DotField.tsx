import { cx } from "../_internal/util";
import styles from "./DotField.module.css";

export { FOS_DOT_FIELD_VERSION } from "./version";

const PHI = 1.6180339887;
const STEP = 10;

export type DotFieldProps = {
  /** golden＝13×8 を黄金比で分けた段ごとに点が小さくなる（既定）／halftone＝円の網点／grid＝そろった方眼 */
  shape?: "golden" | "halftone" | "grid";
  /** halftone・grid の列の数 */
  cols?: number;
  /** 幅（px、既定 208） */
  size?: number;
  className?: string;
};

export type Dot = { key: number; cx: number; cy: number; r: number };

/** 13×8 を「左に正方形 → 上 → 左 → 上」と分けたときの段（0 が最大） */
export function goldenZone(x: number, y: number): number {
  if (x <= 7) return 0;
  if (y <= 4) return 1;
  if (x <= 10) return 2;
  if (y <= 6) return 3;
  return 4;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** 点の並びと、描く範囲（viewBox の幅と高さ） */
export function dotFieldDots(shape: NonNullable<DotFieldProps["shape"]>, cols?: number): { dots: Dot[]; width: number; height: number } {
  const dots: Dot[] = [];
  if (shape === "halftone") {
    const n = cols ?? 15;
    const r0 = (n - 1) / 2;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const d = Math.hypot(x - r0, y - r0) / (r0 + 0.5);
        if (d > 1) continue;
        dots.push({ key: y * n + x, cx: 5 + x * STEP, cy: 5 + y * STEP, r: r2(3.9 * (1 - 0.72 * d * d)) });
      }
    }
    return { dots, width: n * STEP, height: n * STEP };
  }
  const c = shape === "golden" ? 13 : (cols ?? 13);
  const rows = shape === "golden" ? 8 : Math.round(c / PHI);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < c; x++) {
      const r = shape === "golden" ? 3.9 / Math.pow(PHI, goldenZone(x, y)) : 2.6;
      dots.push({ key: y * c + x, cx: 5 + x * STEP, cy: 5 + y * STEP, r: r2(r) });
    }
  }
  return { dots, width: c * STEP, height: rows * STEP };
}

/**
 * 点でできた地紋（DS v18 DotField）。飾りなので読み上げない。動かさない。色は親の color（currentColor）。
 * 1画面に1つ。文字の下に敷かない。画面いっぱいの壁紙にしない。
 */
export function DotField({ shape = "golden", cols, size = 208, className }: DotFieldProps) {
  const { dots, width, height } = dotFieldDots(shape, cols);
  return (
    <svg
      className={cx(styles.field, className)}
      viewBox={`0 0 ${width} ${height}`}
      width={size}
      height={Math.round((size * height) / width)}
      aria-hidden="true"
      focusable="false"
      data-fos="DotField"
    >
      {dots.map((d) => (
        <circle key={d.key} cx={d.cx} cy={d.cy} r={d.r} />
      ))}
    </svg>
  );
}
