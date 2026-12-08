import type { CSSProperties } from "react";
import { cx, formatNumber, type FaceScreen } from "../_internal/util";
import styles from "./BigNumber.module.css";

export { FOS_BIG_NUMBER_VERSION } from "./version";

export type BigNumberSize = "giant" | "xl" | "lg";

export type BigNumberProps = {
  /** 顔の画面だけで使う印（第19版。型で必須。顔の画面のファイル（rules.ts の FACE_SCREEN_FILES）の外で使うと tests/components/fos-face-only.test.ts が止める）。業務の画面・一覧の件数・0件には使わない（タブの横の数字・EmptyState の1行） */
  screen: FaceScreen;
  value: number;
  /** 単位（「件」「円」）。金額は円の整数・税抜 */
  unit?: string;
  /** 名詞で数語（「今月の費用」「止まっている物」） */
  label?: string;
  /** 英字の小見出し（display-sm の大文字）。label が無いときだけ出す（日本語と英語の重ね書きをしない。第19版） */
  en?: string;
  /** 数字の下の小さい補足（「税抜」） */
  sub?: string;
  /** giant＝num-giant 120px（顔の画面に1つだけ）／xl＝num-xl 64px（タイルの主役。既定）／lg＝num-lg 32px（顔の画面の小さなタイル） */
  size?: BigNumberSize;
  /** 回るダイヤルで値まで進める（既定 true）。prefers-reduced-motion では回さない */
  dial?: boolean;
  className?: string;
};

/** 読み上げの言葉：「ラベル 数字単位 補足」を1つにまとめる */
export function bigNumberSpoken({ label, value, unit, sub }: Pick<BigNumberProps, "label" | "value" | "unit" | "sub">): string {
  return [label, `${formatNumber(value)}${unit ?? ""}`, sub].filter(Boolean).join(" ");
}

/**
 * 回る数字のダイヤル。桁ごとに 0〜9 の帯を並べ、その桁の数まで送った位置で描く（サーバーで描いても最後の値が出る）。
 * 最初に出るときだけ、CSS の動き（0 から値まで、桁ごとに stagger-digit ずつ遅らせる）で回る。値が変わると dur-base で送る。
 */
export function Dial({ value, dial = true }: { value: number; dial?: boolean }) {
  const chars = Array.from(formatNumber(value));
  // 桁の番号（区切りの「,」を数えない）。動きの遅れ（stagger-digit）に使う
  const digitIndex = chars.map((_, i) => chars.slice(0, i).filter(isDigit).length);
  return (
    <span className={cx(styles.value, dial && styles.rolling)} aria-hidden="true">
      {chars.map((c, i) =>
        isDigit(c) ? (
          <span key={i} className={styles.dial}>
            <span className={styles.strip} style={{ "--n": Number(c), "--i": digitIndex[i] } as CSSProperties}>
              {DIGITS.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        ) : (
          <span key={i} className={styles.sep}>
            {c}
          </span>
        ),
      )}
    </span>
  );
}

const isDigit = (c: string) => c >= "0" && c <= "9";
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** 数字の長さの段（桁区切りを含む文字の数）。狭い入れ物で何段下げるかを CSS が決める。s＝4字まで／m＝5〜7字／l＝8字から */
export function numberLength(value: number): "s" | "m" | "l" {
  const n = formatNumber(value).length;
  return n <= 4 ? "s" : n <= 7 ? "m" : "l";
}

/** 数字を主役にする部品。極大の等幅の数字に、ごく小さいラベルと単位を添える（DS v18 BigNumber） */
export function BigNumber({ screen, value, unit, label, en, sub, size = "xl", dial = true, className }: BigNumberProps) {
  return (
    <div
      className={cx(styles.bignum, styles[size], className)}
      role="img"
      aria-label={bigNumberSpoken({ label, value, unit, sub })}
      data-fos="BigNumber"
      data-fos-size={size}
      data-fos-screen={screen}
      data-len={numberLength(value)}
    >
      {en && !label ? (
        <span className={styles.en} aria-hidden="true">
          {en}
        </span>
      ) : null}
      {label ? (
        <span className={styles.label} aria-hidden="true">
          {label}
        </span>
      ) : null}
      <span className={styles.row}>
        <Dial value={value} dial={dial} />
        {unit ? (
          <span className={styles.unit} aria-hidden="true">
            {unit}
          </span>
        ) : null}
      </span>
      {sub ? (
        <span className={styles.sub} aria-hidden="true">
          {sub}
        </span>
      ) : null}
    </div>
  );
}
