import styles from "./tone.module.css";

/** 土の地（DS v18 earth-*）。顔の画面のヒーローとタイルの面 */
export type EarthTone = "sand" | "khaki" | "sage" | "olive" | "clay";
/** 差し色（DS v18 signal-*）。データの面で、状態を示さない（1画面に2枚まで） */
export type SignalTone = "yellow" | "orange" | "green" | "oxblood";
/** タイル・カードに塗れる面 */
export type BlockTone = EarthTone | SignalTone | "surface" | "sunk" | "ink";

export const EARTH_TONES: readonly EarthTone[] = ["sand", "khaki", "sage", "olive", "clay"];
export const SIGNAL_TONES: readonly SignalTone[] = ["yellow", "orange", "green", "oxblood"];
export const BLOCK_TONES: readonly BlockTone[] = [...EARTH_TONES, ...SIGNAL_TONES, "surface", "sunk", "ink"];

export const isSignalTone = (t: BlockTone | undefined): t is SignalTone => t !== undefined && (SIGNAL_TONES as readonly string[]).includes(t);

/**
 * 面の class。面の色・面の上の文字の色・くすんだ2行目の色を1つで渡す。
 * 画面の型（PR-3 の Tile・ヒーロー）もこれで土の地を塗る。
 */
export function toneClassName(tone: BlockTone): string {
  return styles[tone] ?? styles.surface;
}
