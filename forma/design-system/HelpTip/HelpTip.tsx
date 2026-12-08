"use client";

import { useId, type CSSProperties, type ReactNode } from "react";
import styles from "./HelpTip.module.css";

export { HELP_TIP_VERSION } from "./version";

/** 読み上げる名前：「〇〇の説明」 */
export function helpTipLabel(label: string): string {
  return `${label.trim()}の説明`;
}

export type HelpTipProps = {
  /** 何の説明か（読み上げの名前に使う。例：「月の上限」→「月の上限の説明」） */
  label: string;
  /** 押すと開く短い説明（1〜3行）。値（名前・メール・検査項目の文など）は畳まずに画面に出す */
  children: ReactNode;
  className?: string;
};

/**
 * 「？」の部品（T66）。説明の文を画面に置かず、押すと開く短い説明に逃がす。
 * - ブラウザの popover を使う：Tab で届き、Enter・Space で開き、Esc と外を押すと閉じる。開いた状態はブラウザが読み上げに伝える
 * - マウスを乗せたときだけ出る（title）形にしない。スマホでは押して開き、画面の下に出す
 * - 押せる大きさは 24px（WCAG 2.2 AA の 24px）。見た目の丸は小さくても、押せる所を取る
 */
export function HelpTip({ label, children, className }: HelpTipProps) {
  const id = useId();
  const panelId = `help-tip-${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const anchor = `--${panelId}`;
  return (
    <span className={[styles.wrap, className].filter(Boolean).join(" ")}>
      <button
        type="button"
        className={styles.trigger}
        popoverTarget={panelId}
        aria-label={helpTipLabel(label)}
        style={{ anchorName: anchor } as unknown as CSSProperties}
      >
        <span aria-hidden="true">?</span>
      </button>
      <span id={panelId} popover="auto" role="note" aria-label={helpTipLabel(label)} className={styles.panel} style={{ positionAnchor: anchor } as unknown as CSSProperties}>
        {children}
      </span>
    </span>
  );
}
