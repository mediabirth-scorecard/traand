import type { ReactNode } from "react";
import { Button, buttonClassName, fosPrimaryProps } from "../Button/Button";
import { Lamp } from "../Lamp/Lamp";
import { Sheet } from "../Sheet/Sheet";
import { cx, STATUS_NAME, type Status } from "../_internal/util";
import styles from "./TurnRow.module.css";

export { FOS_TURN_ROW_VERSION } from "./version";

export type TurnAction = {
  /** 動詞（「承認する」「答える」「つなぐ」） */
  label: string;
  onClick?: () => void;
  /** 別の画面へ移るとき（リンク。見た目はボタン） */
  href?: string;
};

export type TurnRowProps = {
  /** 状態の印（承認待ち＝caution、止まっている＝stop など） */
  status: Status;
  /** 状態の1語（既定は状態の名前） */
  statusLabel?: string;
  /** AI の要約1文（何をすればよいか。40字前後まで。長い分は「…」と省き、全文は詳細で） */
  summary: string;
  /** 待ち時間（「32分待ち」「2日待ち」） */
  waited?: string;
  /** 動詞のボタン1つ */
  action: TurnAction;
  /** 行を押したとき（横から詳細を開く）。無ければ要約は押せない */
  onOpen?: () => void;
  className?: string;
};

function ActionButton({ action }: { action: TurnAction }) {
  if (action.href) {
    return (
      <a href={action.href} className={buttonClassName({ size: "sm" })}>
        {action.label}
      </a>
    );
  }
  return (
    <Button size="sm" onClick={action.onClick}>
      {action.label}
    </Button>
  );
}

/**
 * あなたの番の1件（第19版）：印＋AI の要約1文＋待ち時間＋動詞のボタン1つの1行。種類分け・件数のカードは作らない。
 * 押すと横から詳細（TurnDetail）が開く。ボタンは弱い形（一覧に並ぶので、主の操作は画面に1つの決まりを守る）
 */
export function TurnRow({ status, statusLabel, summary, waited, action, onOpen, className }: TurnRowProps) {
  const word = statusLabel ?? STATUS_NAME[status];
  const body = (
    <>
      <span className={styles.summary}>{summary}</span>
      {waited ? <span className={styles.waited}>{waited}</span> : null}
    </>
  );
  return (
    <li className={cx(styles.row, className)} data-fos="TurnRow" data-status={status}>
      <Lamp status={status} size="sm" ariaLabel={word} />
      {onOpen ? (
        <button type="button" className={styles.open} onClick={onOpen} aria-label={[word, summary, waited].filter(Boolean).join(" ")}>
          {body}
        </button>
      ) : (
        <span className={styles.open}>{body}</span>
      )}
      <ActionButton action={action} />
    </li>
  );
}

/** あなたの番の並び。0件は使う側が EmptyState の1行（「いまは自分の番はありません」）を出す */
export function TurnList({ label = "あなたの番", children, className }: { label?: string; children?: ReactNode; className?: string }) {
  return (
    <ul className={cx(styles.list, className)} aria-label={label} data-fos="TurnList">
      {children}
    </ul>
  );
}

export type TurnDetailProps = {
  open: boolean;
  onClose: () => void;
  /** 題（行の要約と同じ1文） */
  title: string;
  /** 中身（証拠・決めること。Evidence・Facts など） */
  children?: ReactNode;
  /** 行と同じ動詞のボタン（ここでは主） */
  action?: TurnAction;
};

/** あなたの番の1件の詳細。横から開く面（Sheet side）。下に行と同じ動詞の主ボタン1つ */
export function TurnDetail({ open, onClose, title, children, action }: TurnDetailProps) {
  const footer = action ? (
    action.href ? (
      <a href={action.href} className={buttonClassName({ variant: "primary" })} {...fosPrimaryProps}>
        {action.label}
      </a>
    ) : (
      <Button variant="primary" onClick={action.onClick}>
        {action.label}
      </Button>
    )
  ) : undefined;
  return (
    <Sheet open={open} onClose={onClose} title={title} footer={footer} side>
      {children}
    </Sheet>
  );
}
