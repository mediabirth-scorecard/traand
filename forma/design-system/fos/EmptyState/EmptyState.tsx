import { Button } from "../Button/Button";
import { Lamp } from "../Lamp/Lamp";
import { cx, type Status } from "../_internal/util";
import styles from "./EmptyState.module.css";

export { FOS_EMPTY_STATE_VERSION } from "./version";

export type EmptyStateProps = {
  /** 名詞（「変更要請」→「変更要請 なし」と出す）か、「〜はありません」の短い1文（そのまま出す） */
  label: string;
  /**
   * @deprecated 第19版から数字は出さない（0件は1行だけ。大きな数字は使わない）。渡しても描かない（前の画面の呼び方のまま動く）
   */
  value?: number;
  /** @deprecated 第19版から数字は出さないので使わない */
  unit?: string;
  /** 良い空（止まりが 0）は done、ただの空は idle（既定） */
  status?: Status;
  /** 次にすることがあるときだけ、文字だけのボタン1つ（動詞） */
  action?: { label: string; onClick?: () => void };
  className?: string;
};

/** 名詞のラベルに添える「なし」。文で終わるラベル（「〜はありません」「〜ない」）には添えない */
export function emptyStateText(label: string): string {
  const t = label.trim();
  return /(ません|ない|なし|。)$/.test(t) ? t : `${t} なし`;
}

/**
 * 中身が無いことを、Lamp と1行で見せる（第19版 EmptyState）。「変更要請 なし」。大きな数字の 0・枠・絵・説明の文は置かない。
 * 「まだ何もありません。〜してみましょう」とは書かない。0 件の StopPanel（赤い面）は出さない。
 */
export function EmptyState({ label, status = "idle", action, className }: EmptyStateProps) {
  return (
    <div className={cx(styles.empty, className)} data-fos="EmptyState">
      <Lamp status={status} size="xs" />
      <span className={styles.text}>{emptyStateText(label)}</span>
      {action ? (
        <Button variant="text" size="sm" onClick={action.onClick}>
          {action.label}
        </Button>
      ) : null}
    </div>
  );
}
