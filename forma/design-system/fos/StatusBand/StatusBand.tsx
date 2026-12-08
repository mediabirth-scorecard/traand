import type { CSSProperties } from "react";
import { cx, formatNumber, type FaceScreen } from "../_internal/util";
import styles from "./StatusBand.module.css";

export { FOS_STATUS_BAND_VERSION } from "./version";

/** 状態の面（1つの束に1本だけ）。緑の帯は作らない（緑は FORMA の印だけ） */
export type BandStatusTone = "stop" | "caution" | "done" | "ai";
/** 顔の面の色（1つの束に2色まで） */
export type BandFaceTone = "olive" | "sage" | "mist" | "apricot" | "pink" | "brick";
export type BandTone = "plain" | "sunk" | "ink" | BandStatusTone | BandFaceTone;

export type Band = {
  tone?: BandTone;
  /** 英字の見出し（display-lg の大文字）。title が無いときだけ出す（日本語と英語の重ね書きをしない。第19版） */
  en?: string;
  /** 日本語の題（body-sm・太さ 500） */
  title?: string;
  value?: number;
  unit?: string;
};

export type StatusBandProps = Band & {
  /** 顔の画面だけで使う印（第19版。型で必須。顔の画面のファイル（rules.ts の FACE_SCREEN_FILES）の外で使うと tests/components/fos-face-only.test.ts が止める） */
  screen: FaceScreen;
  /** 帯の並び。いちばん後ろ（上）から前（下）へ。いちばん前に、いま見てほしい帯を置く */
  bands?: Band[];
  className?: string;
};

const STATUS_TONES = new Set<BandTone>(["stop", "caution", "done", "ai"]);
const FACE_TONES = new Set<BandTone>(["olive", "sage", "mist", "apricot", "pink", "brick"]);
/** 状態の面と近い顔の面（並べない） */
const NEAR: Array<[BandTone, BandTone]> = [
  ["stop", "brick"],
  ["caution", "apricot"],
];

/**
 * 帯の束が DS の決まりに合っているか。合わない所の文の並び（空なら合っている）。
 * 色の面（状態）は1本まで、顔の面は2色まで、状態の面と近い顔の面を並べない。
 */
export function statusBandProblems(bands: readonly Band[]): string[] {
  const tones = bands.map((b) => b.tone ?? "plain");
  const problems: string[] = [];
  const status = tones.filter((t) => STATUS_TONES.has(t));
  if (status.length > 1) problems.push(`状態の色の面が ${status.length} 本あります（1つの束に1本まで）`);
  const faces = new Set(tones.filter((t) => FACE_TONES.has(t)));
  if (faces.size > 2) problems.push(`顔の面が ${faces.size} 色あります（1つの束に2色まで）`);
  for (const [a, b] of NEAR) if (tones.includes(a) && tones.includes(b)) problems.push(`${a} と ${b} は近い色なので並べません`);
  return problems;
}

/** 状態を重なった見出しの帯で見せる（DS v18 StatusBand）。顔の画面の見出しだけ。業務の表の見出しには使わない */
export function StatusBand({ screen, bands, className, ...single }: StatusBandProps) {
  const list = bands ?? [single];
  return (
    <div className={cx(styles.bands, className)} data-fos="StatusBand" data-fos-screen={screen}>
      {list.map((b, i) => (
        <div
          key={i}
          role="group"
          className={cx(styles.band, styles[b.tone ?? "plain"])}
          style={{ zIndex: i + 1 } as CSSProperties}
          data-fos-status-surface={STATUS_TONES.has(b.tone ?? "plain") ? b.tone : undefined}
          aria-label={[b.title ?? b.en, b.value != null ? `${formatNumber(b.value)}${b.unit ?? ""}` : null].filter(Boolean).join(" ") || undefined}
        >
          <div>
            {b.en && !b.title ? (
              <div className={styles.en} aria-hidden="true">
                {b.en}
              </div>
            ) : null}
            {b.title ? <div className={styles.title}>{b.title}</div> : null}
          </div>
          {b.value != null ? (
            <div className={styles.value}>
              {formatNumber(b.value)}
              {b.unit ? <span className={styles.unit}>{b.unit}</span> : null}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
