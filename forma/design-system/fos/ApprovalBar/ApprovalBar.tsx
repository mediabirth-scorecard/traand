import { useId, type ReactNode } from "react";
import { Button } from "../Button/Button";
import { Lamp } from "../Lamp/Lamp";
import { cx, STATUS_NAME, type Status } from "../_internal/util";
import styles from "./ApprovalBar.module.css";

export { FOS_APPROVAL_BAR_VERSION } from "./version";

export type ApprovalBarProps = {
  /** 関所の記号（MADO-GT-003） */
  code?: string;
  /** 何を決めるか（関所の名前） */
  title: string;
  /** 審判の結果（Lamp と名前） */
  verdict?: { status: Status; label: string };
  /** AI の要約1文（何を確かめて、どうだったか。60字前後まで）。人は読んで決めるだけ（第19版） */
  summary?: string;
  /** 証拠を開く（文字だけのボタン。決めるボタンには数えない）。count は証拠の数 */
  evidence?: { label?: string; count?: number; onOpen?: () => void };
  onApprove?: () => void;
  onReturn?: () => void;
  /** 押した後の返事を待つ間。両方を押せなくする */
  busy?: boolean;
  /** 審判が不合格のとき。承認を押せなくする（画面で止めるだけでなく、窓口でも必ず判定する） */
  approveDisabled?: boolean;
  approveLabel?: string;
  returnLabel?: string;
  /**
   * 「選ぶ」の区画（1.2.0。省略できる）。人が決める物（決まった答え・名前と記号など）を、この帯の中で選ばせる。
   * remaining（残りの数）が 1 以上の間は「承認する」を押せない。理由は Lamp と数字「あと n」だけで見せる（文は置かない）。
   * children に選ぶ物（ChoiceGroup など）を置く。数は使う側が数える（画面で止めるだけでなく、窓口でも必ず判定する）
   */
  pick?: { remaining: number; total?: number; label?: string; children?: ReactNode };
  /** 画面の下に固定する（スマホの承認）。shadow-float を付ける */
  float?: boolean;
  className?: string;
};

/**
 * 関所で人が決めるための並び（第19版 ApprovalBar）。左に何を決めるか、右に「差し戻す」（弱い）と「承認する」（主）。
 * 第19版の承認の要約：summary（AI の要約1文）と evidence（証拠を開く文字だけのボタン）を足すと、
 * 「AI の要約1文＋証拠を開く＋承認する」の形になる。関所はこの形を使う（人が確かめる作業をしない）。
 * 決めるボタンはこの2つだけ（証拠を開くは文字だけ）。AI はこの並びを押さない（押すのは人だけ）。
 * pick（1.2.0）を渡すと、要約の下に「選ぶ」の区画を置き、選び終わるまで（remaining が 0 になるまで）「承認する」を押せなくする。
 */
export function ApprovalBar({
  code,
  title,
  verdict,
  summary,
  evidence,
  onApprove,
  onReturn,
  busy = false,
  approveDisabled = false,
  approveLabel = "承認する",
  returnLabel = "差し戻す",
  float = false,
  pick,
  className,
}: ApprovalBarProps) {
  const remaining = pick ? Math.max(0, Math.floor(pick.remaining)) : 0;
  const picked = pick != null && remaining === 0;
  const pickLabel = pick?.label ?? "選ぶ";
  const pickCount = picked ? STATUS_NAME.done : `あと ${remaining}`;
  // 承認するボタンに「選ぶ あと n」を結ぶ（押せない理由を読み上げで分かるように。1.2.1）
  const pickId = `fos-pick-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <div className={cx(styles.bar, float && styles.float, (summary || pick) && styles.withSummary, className)} role="group" aria-label={title} data-fos="ApprovalBar">
      <div className={styles.main}>
        <div className={styles.body}>
          {code ? <span className={styles.code}>{code}</span> : null}
          <span className={styles.title}>{title}</span>
          {verdict ? <Lamp status={verdict.status} label={verdict.label} size="sm" /> : null}
        </div>
        {summary || evidence ? (
          <div className={styles.summaryRow}>
            {summary ? (
              <p className={styles.summary}>
                <span className={styles.who}>AI</span>
                {summary}
              </p>
            ) : null}
            {evidence ? (
              <Button variant="text" size="sm" onClick={evidence.onOpen}>
                {`${evidence.label ?? "証拠を見る"}${evidence.count != null ? `（${evidence.count}）` : ""}`}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      {pick ? (
        <div className={styles.pick} role="group" aria-label={`${pickLabel} ${pickCount}`} data-fos-pick={picked ? "done" : "open"}>
          <div className={styles.pickHead}>
            <span className={styles.pickLabel} id={`${pickId}-label`}>
              {pickLabel}
            </span>
            {/* Lamp は隣の数と同じことを言うので読み上げない（二重に読まない。1.2.1） */}
            <span aria-hidden="true">
              <Lamp status={picked ? "done" : "caution"} size="xs" ariaLabel={pickCount} />
            </span>
            {/* 残りの数の変化を読み上げる（1.2.1） */}
            <span className={styles.pickCount} id={pickId} aria-live="polite" data-fos-pick-remaining={remaining}>
              {picked && pick.total != null ? `${pick.total}/${pick.total}` : pickCount}
            </span>
          </div>
          {pick.children ? <div className={styles.pickBody}>{pick.children}</div> : null}
        </div>
      ) : null}
      <div className={styles.actions}>
        <Button variant="quiet" onClick={onReturn} busy={busy}>
          {returnLabel}
        </Button>
        <Button variant="primary" onClick={onApprove} busy={busy} disabled={approveDisabled || remaining > 0} aria-describedby={pick ? `${pickId}-label ${pickId}` : undefined}>
          {approveLabel}
        </Button>
      </div>
    </div>
  );
}
