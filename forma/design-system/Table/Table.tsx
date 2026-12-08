import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./Table.module.css";

export { TABLE_VERSION } from "./version";

export type TableColumn<Row> = {
  /** 列の識別子（React の key にも使う） */
  key: string;
  /** 見出しの文字 */
  header: ReactNode;
  /** セルの中身。省くと row[key] を文字にして出す */
  render?: (row: Row) => ReactNode;
  /** 数字は右寄せ・等幅の数字にする */
  numeric?: boolean;
  /** 要素ID（記号-種類-連番）は id の文字（等幅）にする */
  id?: boolean;
  /** その行を代表する列（読み上げで行の見出しになる）。1つだけ指定する */
  rowHeader?: boolean;
};

export type TableProps<Row> = {
  /** 表の名前。表には必ず名前を付ける（読み上げで使う） */
  caption: string;
  /** 名前を画面に出さない（読み上げだけにする） */
  captionHidden?: boolean;
  columns: readonly TableColumn<Row>[];
  rows: readonly Row[];
  /** 行の key */
  rowKey: (row: Row, index: number) => string;
  /**
   * 行を開く先（1.1.0）。渡すと行全体を押せるようにし、右に › を出す（「開く」のボタンを並べない。
   * docs/decisions.md「一流の道具にする 2〜4回目」）。リンクは行の見出しの列に付く。null の行は押せない
   */
  rowHref?: (row: Row) => string | null;
  /** 行がないときに出す文字。既定は「まだありません」 */
  empty?: ReactNode;
  className?: string;
};

/** セルの中身を決める。render があればそれ、なければ row[key] を文字にする（null と undefined は空）。 */
export function cellContent<Row>(column: TableColumn<Row>, row: Row): ReactNode {
  if (column.render) return column.render(row);
  const value = (row as Record<string, unknown>)[column.key];
  if (value === null || value === undefined) return "";
  return String(value);
}

/** 表。見出し行は surface-sunk、行の区切りは line。 */
export function Table<Row>({
  caption,
  captionHidden = false,
  columns,
  rows,
  rowKey,
  empty = "まだありません",
  rowHref,
  className,
}: TableProps<Row>) {
  // リンクを付ける列：行の見出しの列（なければ先頭の列）
  const linkKey = rowHref ? (columns.find((c) => c.rowHeader) ?? columns[0])?.key : undefined;
  const span = columns.length + (rowHref ? 1 : 0);
  const cellClass = (c: TableColumn<Row>) =>
    [c.numeric ? styles.numeric : undefined, c.id ? styles.id : undefined].filter(Boolean).join(" ") || undefined;
  return (
    <div className={[styles.wrap, className].filter(Boolean).join(" ")}>
      <table className={styles.table}>
        <caption className={captionHidden ? styles.srOnly : styles.caption}>{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={cellClass(c)}>
                {c.header}
              </th>
            ))}
            {rowHref ? (
              <th scope="col" className={styles.chevronCell}>
                <span className={styles.srOnly}>開く</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={span} className={styles.empty}>
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row, i) => {
              const href = rowHref?.(row) ?? null;
              const content = (c: TableColumn<Row>) =>
                href && c.key === linkKey ? (
                  <Link href={href} className={styles.rowLink}>
                    {cellContent(c, row)}
                  </Link>
                ) : (
                  cellContent(c, row)
                );
              return (
                <tr key={rowKey(row, i)} className={href ? styles.linkRow : undefined}>
                  {columns.map((c) =>
                    c.rowHeader ? (
                      <th key={c.key} scope="row" className={cellClass(c)}>
                        {content(c)}
                      </th>
                    ) : (
                      <td key={c.key} className={cellClass(c)}>
                        {content(c)}
                      </td>
                    ),
                  )}
                  {rowHref ? (
                    <td className={styles.chevronCell} aria-hidden="true">
                      {href ? (
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" focusable="false">
                          <path d="M9 6l6 6-6 6" />
                        </svg>
                      ) : null}
                    </td>
                  ) : null}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
