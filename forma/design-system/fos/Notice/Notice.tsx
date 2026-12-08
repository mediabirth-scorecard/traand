import type { ReactNode } from "react";
import { Button } from "../Button/Button";
import { Lamp } from "../Lamp/Lamp";
import { cx, type Status } from "../_internal/util";
import styles from "./Notice.module.css";

export { FOS_NOTICE_VERSION } from "./version";

export type NoticeProps = {
  status?: Status;
  /** です・ます調の1文。誤りは「何が起きたか＋どうすればよいか」。「成功しました」だけの中身の無い文・感嘆符は使わない */
  children?: ReactNode;
  /** 次にできることが1つあるときだけ（文字だけのボタン、動詞） */
  action?: { label: string; onClick?: () => void };
  /** 閉じる印（トーストには必ず付ける） */
  onClose?: () => void;
  /** 下に一時だけ出すトースト（長丸・shadow-float、画面の下の中央に1つだけ） */
  toast?: boolean;
  className?: string;
};

/**
 * 画面の中のお知らせの帯と、下に一時だけ出すトースト（DS v18 Notice）。
 * 状態は色の面ではなく頭の Lamp で見せる（帯は surface）。stop は読み上げで割り込む（role="alert"）、他は role="status"。
 * 止まりの知らせは自動で消さない（消すのは使う側。トーストを2つ以上重ねない）。
 */
export function Notice({ status = "idle", children, action, onClose, toast = false, className }: NoticeProps) {
  return (
    <div
      className={cx(styles.notice, toast && styles.toast, className)}
      role={status === "stop" ? "alert" : "status"}
      data-fos="Notice"
      data-fos-toast={toast ? "" : undefined}
    >
      <Lamp status={status} size="sm" />
      <span className={styles.text}>{children}</span>
      {action ? (
        <Button variant="text" size="sm" onClick={action.onClick}>
          {action.label}
        </Button>
      ) : null}
      {onClose ? (
        <button type="button" className={styles.close} aria-label="閉じる" onClick={onClose}>
          <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth={1.75} fill="none" />
          </svg>
        </button>
      ) : null}
    </div>
  );
}
