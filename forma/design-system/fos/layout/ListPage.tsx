// ListPage（一覧、業務。設計 2.6）。同じ種類の物が並ぶ画面（自分の予約・通知・予約状況・メニュー・予約した人）。
// 区画：header（PageHeader）→ summary（0〜4）→ toolbar（範囲・絞り込み・検索・時点）→ list（表）→ overflow →（開いたときだけ）panel
// - wide は部品の Table（日にちの見出しごとに1つ、見出しは表の名前）、compact は行の並び（priority 1 が1行目、2 が2行目を「·」でつなぐ、3 は出さない）
// - 絞り込みは部品の SelectField（compact は「絞り込む（n）」から部品の Sheet）、検索は部品の Field
// - 新しい行を上に差し込まない。今に一番近い行は highlight（surface-sunk・太さ 500）。しま模様・縦の線・色の付いた行は作らない
// - panel を開いている間、header の主は弱いに下がる（主は panel の「保存する」1つ）。panel は wide で右の段、compact で Sheet
import Link from "next/link";
import type * as React from "react";
import { Action } from "./Action";
import { ListFilters, PanelFrame } from "./ListPageParts";
import { buttonClassName, cx, Field, Table, Tabs } from "./parts";
import { PageHeader } from "./PageHeader";
import { Slot } from "./StateSlot";
import { Summary } from "./Summary";
import p from "./page.module.css";
import s from "./ListPage.module.css";
import t from "./type.module.css";
import { layoutRule, upTo } from "./guard";
import type { ListColumn, ListPageProps } from "./types";

function cell<R>(c: ListColumn<R>, row: R): React.ReactNode {
  if (c.render) return c.render(row);
  const v = (row as Record<string, unknown>)[c.key];
  if (v === null || v === undefined) return "";
  if (c.type === "num" && typeof v === "number") return v.toLocaleString("ja-JP");
  return String(v);
}

const numClass = <R,>(c: ListColumn<R>) => (c.type === "num" ? s.num : c.type === "code" ? s.code : undefined);

/** 行を日にちの見出しで分ける（groupBy が無いときは1つ）。並びの順は変えない */
export function groupRows<R>(rows: R[], by?: (r: R) => string): Array<{ label: string | null; rows: R[] }> {
  if (!by) return [{ label: null, rows }];
  const out: Array<{ label: string; rows: R[] }> = [];
  for (const r of rows) {
    const g = by(r);
    const last = out[out.length - 1];
    if (last && last.label === g) last.rows.push(r);
    else out.push({ label: g, rows: [r] });
  }
  return out;
}

export function ListPage<R>({ header, summary, summarySkeleton = 3, scope, filters, search, asOf, list, panel }: ListPageProps<R>) {
  const cols = list.columns;
  layoutRule(cols.filter((c) => c.priority === 1).length <= 2, "ListPage の列で priority 1 は 2 つまでです。");
  layoutRule(!(list.rowHref && list.onRowSelect), "ListPage の list は rowHref と onRowSelect のどちらか1つです。");
  if (scope) layoutRule(scope.items.length >= 2 && scope.items.length <= 6, `ListPage の scope は 2〜6 です（${scope.items.length}）。`);
  const shownFilters = upTo(filters, 3, "ListPage の絞り込み");
  const open = Boolean(panel?.open);
  const p1 = cols.filter((c) => c.priority === 1);
  const p2 = cols.filter((c) => c.priority === 2);
  const hasToolbar = Boolean(scope || shownFilters.length > 0 || search || asOf);
  const pressable = Boolean(list.rowHref || list.onRowSelect);

  /** 行を開く物（リンクか、panel を開くボタン）。行全体を押せるように、::after で行に広げる */
  const rowOpen = (row: R, children: React.ReactNode, className: string) => {
    if (list.rowHref) {
      return (
        <Link href={list.rowHref(row)} className={className}>
          {children}
        </Link>
      );
    }
    if (list.onRowSelect) {
      const pick = list.onRowSelect;
      return (
        <button type="button" className={className} onClick={() => pick(row)}>
          {children}
        </button>
      );
    }
    return <span className={className}>{children}</span>;
  };

  // wide の表の1列目に、行を開く物と今に近い行の印を入れる（部品の Table はセルの中身だけを受けるため）
  // 日にちの見出しごとの表で列の位置がそろうよう、表の列の幅を固定の決まりにする（数字・記号の列は既定 8em、ほかは残りを等分）
  const sized = cols.map((c) => (c.width || (c.type !== "num" && c.type !== "code") ? c : { ...c, width: "8em" }));
  const tableColumns: ListColumn<R>[] = sized.map((c, i) =>
    i === 0
      ? {
          ...c,
          render: (row: R) => (
            <>
              {list.highlight?.(row) ? <span className={s.mark} data-fos-highlight="" aria-hidden="true" /> : null}
              {pressable ? rowOpen(row, cell(c, row), s.stretch) : cell(c, row)}
            </>
          ),
        }
      : c,
  );

  return (
    <div className={cx(p.page, "fos-kind-work")} data-fos-type="ListPage" data-fos-kind="work" data-fos-mode="work" data-fos-state={list.state.kind}>
      <PageHeader {...header} demotePrimary={open} />
      {summary ? <Summary state={summary} max={4} skeletonTiles={summarySkeleton} /> : null}
      {hasToolbar ? (
        <div className={s.toolbar} data-fos-region="toolbar">
          {scope ? <Tabs {...scope} className={cx(s.scope, scope.className)} /> : null}
          <div className={s.tools}>
            {shownFilters.length > 0 ? <ListFilters filters={shownFilters} /> : null}
            {search ? (
              <form
                className={s.search}
                role="search"
                onSubmit={(e) => {
                  e.preventDefault();
                  search.onSubmit();
                }}
              >
                <Field className={s.searchField} type="search" label={search.label} value={search.value} onChange={(e) => search.onChange(e.target.value)} />
                <button type="submit" className={buttonClassName("text")}>
                  探す
                </button>
              </form>
            ) : null}
            {asOf ? (
              <span className={cx(s.asOf, asOf.stale && s.stale)}>
                <span className={t.numSm}>{asOf.at}</span>
                <span className={t.bodySm}>時点</span>
                {asOf.stale && asOf.onReload ? <Action spec={{ label: "読み直す", onClick: asOf.onReload }} look="text" /> : null}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
      <div className={cx(s.body, open && s.withPanel)}>
        <div className={s.list} data-fos-region="list">
          <Slot state={list.state} skeleton={{ rows: list.skeletonRows ?? 5 }}>
            {(rows: R[]) => {
              const gs = groupRows(rows, list.groupBy);
              return (
                <>
                  <div className={s.tables}>
                    {gs.map((g, gi) => (
                      <Table<R>
                        key={g.label ?? gi}
                        className={s.table}
                        columns={tableColumns}
                        rows={g.rows}
                        rowKey={(r) => list.rowKey(r)}
                        caption={g.label ?? list.caption}
                        captionHidden={g.label === null}
                      />
                    ))}
                  </div>
                  <ul className={s.rows} aria-label={list.caption}>
                    {gs.map((g, gi) => (
                      <li key={g.label ?? gi} className={s.rowGroup}>
                        {g.label !== null ? <span className={cx(t.label, s.groupHead)}>{g.label}</span> : null}
                        <ul className={s.rowList}>
                          {g.rows.map((row) => (
                            <li key={list.rowKey(row)} className={cx(list.highlight?.(row) && s.highlight)}>
                              {rowOpen(
                                row,
                                <>
                                  <span className={s.line1}>
                                    {p1.map((c, i) => (
                                      <span key={c.key} className={cx(i === 0 ? s.lead : s.trail, numClass(c), t.body)}>
                                        {cell(c, row)}
                                      </span>
                                    ))}
                                  </span>
                                  {p2.length > 0 ? (
                                    <span className={cx(t.bodySm, s.line2)}>
                                      {p2.map((c, i) => (
                                        <span key={c.key} className={numClass(c)}>
                                          {i > 0 ? <span aria-hidden="true"> · </span> : null}
                                          {cell(c, row)}
                                        </span>
                                      ))}
                                    </span>
                                  ) : null}
                                </>,
                                cx(s.rowItem, pressable && s.rowPress),
                              )}
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                </>
              );
            }}
          </Slot>
        </div>
        {panel && panel.open ? (
          <PanelFrame title={panel.title} onClose={panel.onClose}>
            {panel.children}
          </PanelFrame>
        ) : null}
      </div>
    </div>
  );
}
