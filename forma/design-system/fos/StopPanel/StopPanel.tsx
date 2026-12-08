import { BigNumber } from "../BigNumber/BigNumber";
import { Button, buttonClassName } from "../Button/Button";
import { Lamp } from "../Lamp/Lamp";
import { cx, STATUS_NAME, type FaceScreen } from "../_internal/util";
import { isRelativeHref } from "./href";
import styles from "./StopPanel.module.css";

export { isRelativeHref } from "./href";

export { FOS_STOP_PANEL_VERSION } from "./version";

export type StopItem = {
  /** 記号（MADO-GT-003） */
  code: string;
  /** 短い句・です・ます調（「審判が不合格です」）。感嘆符は使わない */
  reason: string;
  /** どのラインか（「ライン5 検査」） */
  line?: string;
  /**
   * 押す物（動詞1つ。「答える」「承認の1枚を開く」）。何を押せば続くかを行ごとに出す（2.1.0。省略できる）。
   * 押す物が無い（FORMA が直している）物は止まりに出さず、進めている物（AiWorking）に出す。主の操作には数えない（弱いボタン）
   */
  action?: StopAction;
};

/**
 * 止まりの行の押す物。画面を移るなら href（リンク）、その場で開くなら onClick。どちらか1つが必須（何もしないボタンを出さない。UXP-0 の点検 低）。
 * href は同じ FORMA の中の相対の住所だけ（"/" で始まり、"//" や "/\" で始まらない）。外れたらボタンを出さない
 */
export type StopAction = { label: string; href: string; onClick?: never } | { label: string; onClick: () => void; href?: never };

function StopActionButton({ action, code }: { action: StopAction; code: string }) {
  // 読み上げは「答える SALON-RS-004」（同じ動詞が並んでも、どの止まりの物か分かる。見える言葉で始める）
  const name = code ? `${action.label} ${code}` : action.label;
  if (typeof action.href === "string") {
    if (!isRelativeHref(action.href)) return null;
    return (
      <a href={action.href} className={cx(buttonClassName({ size: "sm" }), styles.act)} aria-label={name} data-fos-stop-action="">
        {action.label}
      </a>
    );
  }
  if (typeof action.onClick !== "function") return null;
  return (
    <Button size="sm" className={styles.act} onClick={action.onClick} aria-label={name} data-fos-stop-action="">
      {action.label}
    </Button>
  );
}

export type StopPanelProps = {
  /** 顔の画面だけで使う印（第19版。型で必須。顔の画面のファイル（rules.ts の FACE_SCREEN_FILES）の外で使うと tests/components/fos-face-only.test.ts が止める）。業務の画面の止まりは表の状態の列（Lamp）で */
  screen: FaceScreen;
  items: StopItem[];
  /** 並びと違う数を出すとき（並びは先頭の数件だけ、など） */
  count?: number;
  /** 既定「止まっている物」 */
  title?: string;
  className?: string;
};

/**
 * 止まっている物を、1画面1色の赤（stop）の面で見せる顔の部品（DS v18 StopPanel）。
 * 0 件のときは何も描かない（赤い面を空で置かない。空は EmptyState status="done"）。
 * 行に action（動詞1つ）を渡すと、行の右（390 では理由の下）に押す物を出す（2.1.0）。
 */
export function StopPanel({ screen, items, count, title = "止まっている物", className }: StopPanelProps) {
  const n = count ?? items.length;
  if (n <= 0) return null;
  return (
    <div
      role="group"
      className={cx(styles.panel, className)}
      aria-label={`${title} ${n}件`}
      data-fos="StopPanel"
      data-fos-status-surface="stop"
      data-fos-screen={screen}
    >
      <div className={styles.head}>
        <BigNumber screen={screen} value={n} unit="件" label={title} size="giant" />
      </div>
      <ul className={styles.list}>
        {items.map((it, i) => (
          <li key={it.code || i} className={styles.item}>
            <Lamp status="stop" size="sm" ariaLabel={STATUS_NAME.stop} />
            <span className={styles.code}>{it.code}</span>
            <span className={styles.reason}>{it.reason}</span>
            {it.line ? <span className={styles.line}>{it.line}</span> : null}
            {it.action ? <StopActionButton action={it.action} code={it.code} /> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
