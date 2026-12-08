import type { ButtonHTMLAttributes } from "react";
import styles from "./Button.module.css";

export { BUTTON_VERSION } from "./version";

/**
 * primary：brand の面に on-brand の文字（承認する、など1画面の主な操作）
 * secondary：surface の面に line-strong の枠（差し戻す、やめる、など）
 * text：文字だけ（やめる、詳しく、など並べても目立たせない操作）
 * ink：ink の面に surface の文字（1.1.0 から使わない。主・控えめ・文字だけの3つにそろえる。使っている画面が外すまで残す）
 * 押せないときの形は種類によらず1つ（disabled か aria-disabled="true"）
 */
export type ButtonVariant = "primary" | "secondary" | "text" | "ink";
/** md＝高さ 36（既定）／sm＝詰めた行の 32／lg＝関所の「承認する」など */
export type ButtonSize = "md" | "sm" | "lg";

export type ButtonStyleOptions = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** 横幅いっぱいに広げる */
  block?: boolean;
};

/**
 * ボタンの見た目の class。リンク（next/link の Link など）をボタンの見た目にするときにも使う。
 * ただし、画面を移るものはリンク、その場で何かを起こすものは Button にする。
 */
export function buttonClassName({ variant = "primary", size = "md", block = false }: ButtonStyleOptions = {}): string {
  return [styles.button, styles[variant], styles[size], block ? styles.block : undefined].filter(Boolean).join(" ");
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & ButtonStyleOptions;

/** ボタン。文言は動詞で書く（承認する、差し戻す）。「OK」「はい」は使わない。 */
export function Button({ variant, size, block, className, type = "button", ...rest }: ButtonProps) {
  const cls = [buttonClassName({ variant, size, block }), className].filter(Boolean).join(" ");
  return <button type={type} className={cls} {...rest} />;
}
