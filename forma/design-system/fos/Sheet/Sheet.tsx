"use client";

import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../_internal/util";
import styles from "./Sheet.module.css";

export { FOS_SHEET_VERSION } from "./version";

export type SheetProps = {
  /** 開いているか（使う側が持つ） */
  open: boolean;
  /** 閉じる（Esc・外の暗い所・閉じる印）。閉じたら開いたボタンに焦点を戻す */
  onClose: () => void;
  /** 面の題（heading 18。「絞り込み」「その他」）。読み上げの名前にもなる */
  title: string;
  children?: ReactNode;
  /** 下に並べる操作（主1つ＋弱い1つまで。Button） */
  footer?: ReactNode;
  /** 横から開く詳細（第19版）。幅の広い画面では右から出る縦長の面（幅 --layout-panel）、狭い画面では下から出る。一覧の1件の詳細に使う */
  side?: boolean;
  className?: string;
};

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Tab が面の外へ出ないように、端で反対の端へ回す先 */
export function trapTarget(index: number, count: number, shift: boolean): number | null {
  if (count === 0) return null;
  if (shift && index <= 0) return count - 1;
  if (!shift && index >= count - 1) return 0;
  return null;
}

/**
 * 下から出る面（第19版に足す案：画面の型の設計 D3）。その他・絞り込み・390 の補足に使う。
 * surface の面・上の角 radius-lg・shadow-float。確かめの窓（「本当に〜しますか」）には使わない（確かめはその場の2段）。
 * 開くと題に焦点が入り、Tab は面の中を回り、Esc・閉じる印・外の暗い所で閉じ、閉じると開いたボタンに焦点が戻る。
 */
export function Sheet({ open, onClose, title, children, footer, side = false, className }: SheetProps) {
  const titleId = `fos-sheet-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const panelRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    titleRef.current?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus();
    };
  }, [open]);

  if (!open) return null;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !panelRef.current) return;
    const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    const at = items.indexOf(document.activeElement as HTMLElement);
    const to = trapTarget(at, items.length, e.shiftKey);
    if (to !== null) {
      e.preventDefault();
      items[to]?.focus();
    }
  };

  return (
    <div className={cx(styles.layer, side && styles.side)} data-fos="Sheet" data-fos-sheet={side ? "side" : "bottom"}>
      {/* 外の暗い所：押すと閉じる。閉じる印と Esc があるので、読み上げと Tab からは外す（tabIndex=-1・aria-hidden） */}
      <button type="button" className={styles.scrim} tabIndex={-1} aria-hidden="true" onClick={onClose} />
      <div ref={panelRef} className={cx(styles.sheet, className)} role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDown={onKeyDown}>
        <div className={styles.head}>
          <h2 ref={titleRef} id={titleId} className={styles.title} tabIndex={-1}>
            {title}
          </h2>
          <button type="button" className={styles.close} aria-label="閉じる" onClick={onClose}>
            <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth={1.75} fill="none" />
            </svg>
          </button>
        </div>
        <div className={styles.body}>{children}</div>
        {footer ? <div className={styles.footer}>{footer}</div> : null}
      </div>
    </div>
  );
}
