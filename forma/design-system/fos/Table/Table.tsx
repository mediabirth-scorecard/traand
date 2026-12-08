import type { ReactNode } from "react";
import { Lamp } from "../Lamp/Lamp";
import { cx, formatNumber, type Status } from "../_internal/util";
import styles from "./Table.module.css";

export { FOS_TABLE_VERSION } from "./version";

/**
 * 列の種類（第19版）。
 * text＝名前・本文（伸びる列。1行で「…」と省く）／num＝数字・金額（縮まない・右寄せ・等幅数字）／code＝記号（MADO-GT-003。縮まない）／
 * status＝状態（Lamp＋1語。縮まない・折らない）／date＝日時（縮まない。表では短い形：今日なら 21:40、今年なら 10/18 21:40）
 */
export type TableColumnType = "text" | "num" | "code" | "status" | "date";

/** fixed＝縮まない列（中身の幅のまま・折らない）／grow＝伸びる列（残りの幅を分け合い、1行で「…」と省く） */
export type TableColumnFit = "fixed" | "grow";

/** 状態の列の値（type: "status" で render を渡さないとき） */
export type TableStatus = { status: Status; label: string };

export type TableColumn<R> = {
  key: string;
  /** 列の名前（label 12px・ink-muted。読まなくて済む物）。金額は「円・税抜」と書く */
  label: string;
  type?: TableColumnType;
  /** 縮まない列か伸びる列か。既定は text だけ grow、ほかは fixed */
  fit?: TableColumnFit;
  /** 伸びる列で「…」と省かず折り返す（本文を全部読ませる表だけ。既定は省く。全文は開いた時に出す） */
  wrap?: boolean;
  /** 伸びる列の一番狭い幅（既定 6em）。狭い画面で表がこれより狭くなるときは、表の枠の中だけ横に送る */
  minWidth?: string;
  /** 列の幅（"8em"・"20%" など）。決まりの幅（fit）より強い */
  width?: string;
  /** セルの中身。状態の列は文字の色ではなく Lamp（size="sm"）と1語で */
  render?: (row: R) => ReactNode;
};

export type TableProps<R> = {
  columns: TableColumn<R>[];
  rows: R[];
  /** 表の名前（必ず付ける。読み上げと、横に送る枠の名前になる。見せる題が画面の見出しにあるときは captionHidden） */
  caption: string;
  /** 見せない caption（題が画面の見出しにあるとき） */
  captionHidden?: boolean;
  /** 行のキー（既定は row.id、無ければ並びの番号） */
  rowKey?: (row: R, index: number) => string;
  /** 行の見出しにする列の key（scope="row" の th で描く。読み上げで行の名前になる） */
  rowHeader?: string;
  /** 日時の列の「今日」を決める時刻（既定は今。試験と見本で決まった日にする） */
  now?: Date;
  className?: string;
  /** 600px より狭い幅で、行を縦に積む（見出しの行は読み上げだけに残し、各セルの上に列の名前を小さく付ける）。表の枠の中で横に送らせない表に使う。
   * 縦に積むと表の意味が外れる環境があるため、role（table・rowgroup・row・columnheader・rowheader・cell）を明示する。
   * 列の幅（width・minWidth）は使わない（付けない。幅を渡さない列だけの表に使う） */
  stack?: boolean;
};

const TOKYO = "Asia/Tokyo";
const parts = (d: Date) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: TOKYO, year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return { y: p.year ?? "", m: p.month ?? "", d: p.day ?? "", hm: `${p.hour ?? ""}:${p.minute ?? ""}` };
};

/**
 * 表の中の日時の短い形（東京の時刻）。今日なら「21:40」、今年なら「10/18 21:40」、前の年なら「2025/10/18」。
 * 日付だけ（2026-10-18）は「10/18」（前の年は「2025/10/18」）。読めない値はそのまま
 */
export function tableDate(value: string | number | Date, now: Date = new Date()): string {
  const dateOnly = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const d = value instanceof Date ? value : new Date(dateOnly ? `${value}T00:00:00+09:00` : value);
  if (Number.isNaN(d.getTime())) return String(value);
  const a = parts(d);
  const b = parts(now);
  if (a.y !== b.y) return `${a.y}/${a.m}/${a.d}`;
  if (dateOnly) return `${a.m}/${a.d}`;
  if (a.m === b.m && a.d === b.d) return a.hm;
  return `${a.m}/${a.d} ${a.hm}`;
}

const isStatus = (v: unknown): v is TableStatus => typeof v === "object" && v !== null && "status" in v && "label" in v;

/** セルの中身：render があればそれ、num は日本の桁区切り、date は短い形、status は Lamp と1語、null・undefined は空 */
export function tableCell<R>(column: TableColumn<R>, row: R, now?: Date): ReactNode {
  if (column.render) return column.render(row);
  const v = (row as Record<string, unknown>)[column.key];
  if (v === null || v === undefined) return "";
  if (column.type === "num" && typeof v === "number") return formatNumber(v);
  if (column.type === "date" && (typeof v === "string" || typeof v === "number" || v instanceof Date)) {
    const iso = v instanceof Date ? v.toISOString() : String(v);
    return <time dateTime={iso}>{tableDate(v, now)}</time>;
  }
  if (column.type === "status" && isStatus(v)) return <Lamp status={v.status} label={v.label} size="sm" />;
  return String(v);
}

/** 列が縮まない列か伸びる列か（fit が無ければ text だけ grow） */
export function tableColumnFit<R>(c: Pick<TableColumn<R>, "type" | "fit">): TableColumnFit {
  return c.fit ?? ((c.type ?? "text") === "text" ? "grow" : "fixed");
}

/**
 * 列の決まりの class（種類と、縮まない・伸びる）。plain は、セルの中身が文字だけ（文字列・数）か。
 * 伸びる列で「…」と省くのは文字だけのセルだけ。部品（Lamp・リンク・印の並びなど）を render で入れたセルは省かず、
 * 一番狭い幅（6em）を持って折り返す（1字ずつ縦に折れず、部品が切れない）。Lamp の入ったセルは折らない（CSS の :has）
 */
export function tableColumnClass<R>(c: Pick<TableColumn<R>, "type" | "fit" | "wrap">, plain = true): string | undefined {
  const fit = tableColumnFit(c);
  const type = c.type === "num" ? styles.num : c.type === "code" ? styles.code : c.type === "date" ? styles.date : c.type === "status" ? styles.status : undefined;
  const grow = c.wrap ? styles.growWrap : plain ? styles.grow : styles.growNode;
  return cx(type, fit === "grow" ? grow : styles.fixed);
}

/** 列の最小の幅。minWidth があればそれ、無ければ絶対の幅（em・px・rem）の width。% の幅は床にしない。
 * 幅を渡した列は、伸びる列の長い文に押されて縮まない（自動の列幅の配分は、折れる中身の列から先に縮めるため、渡した幅が効かなくなる） */
export function tableColumnFloor<R>(c: Pick<TableColumn<R>, "minWidth" | "width">): string | undefined {
  if (c.minWidth) return c.minWidth;
  return c.width && /^\d+(\.\d+)?(em|rem|px|ch)$/.test(c.width) ? c.width : undefined;
}

const isPlain = (n: ReactNode) => typeof n === "string" || typeof n === "number";

/**
 * 業務の一覧の表（第19版 Table）。行の高さ 48px 前後、セルは body-sm（14px）。縦の線・しま模様・色の付いた行は作らない。
 * 列は「縮まない列（記号・日時・数字・状態）」と「伸びて1行で『…』と省く列（名前・本文）」に分かれ、文字が1字ずつ縦に折れることはない。
 * 省いた全文は、読み上げではそのまま読まれ（文字は残したまま見た目だけ省く）、マウスを乗せた行・焦点のある行では折り返して全部出る。
 * 狭い幅では表の枠の中だけ横に送る（ページは横に送らない）。枠は role="region"・名前（caption）・tabIndex=0 で、
 * 押せる物の無い表でもキーボードの矢印で横に送れる（axe の scrollable-region-focusable）。行が無いときは使う側が EmptyState の1行を出す。
 */
export function Table<R>({ columns, rows, caption, captionHidden = false, rowKey, rowHeader, now, className, stack = false }: TableProps<R>) {
  return (
    <div className={cx(styles.wrap, stack && styles.stack, className)} role="region" aria-label={caption} tabIndex={0} data-fos="Table">
      <table className={styles.table} role={stack ? "table" : undefined}>
        <caption className={cx(captionHidden && styles.hidden)}>{caption}</caption>
        <thead role={stack ? "rowgroup" : undefined}>
          <tr role={stack ? "row" : undefined}>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                role={stack ? "columnheader" : undefined}
                className={tableColumnClass(c)}
                data-fos-fit={tableColumnFit(c)}
                style={!stack && (c.width || c.minWidth) ? { width: c.width, minWidth: tableColumnFloor(c) } : undefined}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role={stack ? "rowgroup" : undefined}>
          {rows.map((r, i) => {
            const id = (r as { id?: unknown }).id;
            const key = rowKey ? rowKey(r, i) : typeof id === "string" || typeof id === "number" ? String(id) : String(i);
            return (
              <tr key={key} role={stack ? "row" : undefined}>
                {columns.map((c) => {
                  const content = tableCell(c, r, now);
                  const cls = tableColumnClass(c, isPlain(content));
                  const floor = tableColumnFloor(c);
                  const style = !stack && floor ? { minWidth: floor } : undefined;
                  return c.key === rowHeader ? (
                    <th key={c.key} scope="row" role={stack ? "rowheader" : undefined} className={cx(styles.rowHeader, cls)} style={style}>
                      {content}
                    </th>
                  ) : (
                    <td key={c.key} role={stack ? "cell" : undefined} className={cls} style={style} data-label={c.label}>
                      {content}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
