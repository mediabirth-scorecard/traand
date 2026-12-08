import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "../_internal/util";
import styles from "./Button.module.css";

export { FOS_BUTTON_VERSION } from "./version";

/**
 * 押す物の形（DS v18 Button）。
 * primary＝主（長丸の ink の塗り。1画面・1つの帯・1つのタイルに1つ）／quiet＝弱い（line-strong の線）／text＝文字だけ／
 * round＝丸い矢印（「次へ進む」だけ。文字が無いので aria-label が要る）
 */
export type ButtonVariant = "primary" | "quiet" | "text" | "round";
/** md＝高さ 44（既定）／sm＝32（表の行・帯の中） */
export type ButtonSize = "md" | "sm";

export type ButtonStyleOptions = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** 横幅いっぱい（390 の下の固定の帯など） */
  block?: boolean;
};

/**
 * ボタンの見た目の class。画面を移る物はリンク（next/link）にして、見た目だけこれで揃える。
 * 主の見た目のリンクにも data-fos-primary を付けること（主は1画面に1つの検査が数える。fosPrimaryProps を使う）。
 */
export function buttonClassName({ variant = "quiet", size = "md", block = false }: ButtonStyleOptions = {}): string {
  return cx(styles.button, styles[variant], size === "sm" && styles.sm, block && styles.block);
}

/** 主の操作に付ける印。「主は1画面に1つ」の検査（auditFosMarkup）が数える */
export const fosPrimaryProps = { "data-fos-primary": "" } as const;

type Native = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children">;

type ButtonBase = Native & {
  size?: ButtonSize;
  block?: boolean;
  /** 押した後の返事を待つ間。押せなくして読み上げに「待っている」と伝える（300ms 未満は見た目を変えない） */
  busy?: boolean;
};

/** ラベルは動詞で終える（「承認する」「送る」）。「OK」「はい」・感嘆符・絵文字は使わない */
export type ButtonProps =
  | (ButtonBase & { variant?: "primary" | "quiet" | "text"; children: ReactNode })
  | (ButtonBase & { variant: "round"; "aria-label": string; children?: ReactNode });

function Arrow() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" focusable="false">
      <path d="M4 10h11M11 5l5 5-5 5" stroke="currentColor" strokeWidth={2} strokeLinecap="square" />
    </svg>
  );
}

export function Button(props: ButtonProps) {
  const { variant = "quiet", size, block, busy, className, type = "button", disabled, children, onClick, ...rest } = props;
  const content = variant === "round" ? (children ?? <Arrow />) : children;
  // 返事待ちは disabled にせず aria-disabled（焦点がボタンから外れて、読み上げで位置を失わないように）。押しても何もしない
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled}
      aria-disabled={busy ? true : undefined}
      aria-busy={busy ? true : undefined}
      onClick={busy ? (e) => e.preventDefault() : onClick}
      className={cx(buttonClassName({ variant, size, block }), className)}
      {...(variant === "primary" || variant === "round" ? fosPrimaryProps : {})}
    >
      {content}
    </button>
  );
}
