"use client";

import { useState } from "react";
import { Lamp } from "../Lamp/Lamp";
import { cx } from "../_internal/util";
import styles from "./ActionNote.module.css";

export { FOS_ACTION_NOTE_VERSION } from "./version";

export type ActionNoteProps = {
  /** 1文：何が起きるか＋元に戻せるか（「押すと予約を取り消します。元には戻せません。」）。です・ます調、感嘆符なし */
  children: string;
  /** 元に戻せない操作。頭に Lamp caution を置く（色の面や赤い文字にはしない） */
  irreversible?: boolean;
  /** 1行で切る（390 の下の固定の帯）。押すと全文 */
  clamp?: boolean;
  /** ボタンの aria-describedby から指す id（必ず渡し、ボタンの aria-describedby に同じ物を書く） */
  id: string;
  className?: string;
};

/**
 * 主の操作のそばの1文（FORMA 独自の部品を FOS の見た目で作り直した物：画面の型の設計 D7）。
 * ボタンの左（390 では上）に置き、ボタンの aria-describedby からこの id（props の id）を指す。
 * 説明の文を増やす部品ではない。ボタンの名前（動詞＋結果）だけで伝わらない「戻せるか」だけを書く。
 */
export function ActionNote({ children, irreversible = false, clamp = false, id, className }: ActionNoteProps) {
  const [open, setOpen] = useState(false);
  const body = (
    <>
      {irreversible ? <Lamp status="caution" size="sm" ariaLabel="元に戻せません" /> : null}
      <span className={styles.text}>{children}</span>
    </>
  );
  if (clamp) {
    return (
      <button
        type="button"
        id={id}
        className={cx(styles.note, styles.clamp, open && styles.open, className)}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        data-fos="ActionNote"
      >
        {body}
      </button>
    );
  }
  return (
    <p id={id} className={cx(styles.note, className)} data-fos="ActionNote">
      {body}
    </p>
  );
}
