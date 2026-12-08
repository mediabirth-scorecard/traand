"use client";
// ListPage の中で開け閉めの状態を持つ所：絞り込み（wide は並べる、compact は「絞り込む（n）」から Sheet）と、行の編集の段（panel）。
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { buttonClassName, cx, SelectField, Sheet } from "./parts";
import s from "./ListPage.module.css";
import t from "./type.module.css";
import type { ListFilter } from "./types";

const WIDE = "(min-width: 1024px)";

/** wide（1024px 以上）か。サーバーで描くときは wide とみなす（描き直しで compact に替わる） */
export function useWide(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(WIDE);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

/** 絞り込みのうち、最初の選びから変えた物の数（「絞り込む（n）」の n） */
export const changedFilters = (filters: Pick<ListFilter, "value" | "options">[]) => filters.filter((f) => f.value !== f.options[0]?.value).length;

function Selects({ filters }: { filters: ListFilter[] }) {
  return (
    <>
      {filters.map((f) => (
        <SelectField key={f.id} className={s.filter} label={f.label} value={f.value} options={f.options} onChange={(e) => f.onChange(e.target.value)} />
      ))}
    </>
  );
}

export function ListFilters({ filters }: { filters: ListFilter[] }) {
  const [open, setOpen] = useState(false);
  const n = changedFilters(filters);
  return (
    <>
      <div className={s.filtersWide}>
        <Selects filters={filters} />
      </div>
      <span className={s.filtersCompact}>
        <button type="button" className={buttonClassName("text")} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
          {n > 0 ? `絞り込む（${n}）` : "絞り込む"}
        </button>
        <Sheet open={open} onClose={() => setOpen(false)} title="絞り込む">
          <div className={s.sheetFields}>
            <Selects filters={filters} />
          </div>
        </Sheet>
      </span>
    </>
  );
}

/** 行の編集の段。wide は右の 400px の段（開くと題に焦点を移す）、compact は Sheet（焦点の閉じ込め・Esc・閉じると焦点が戻る） */
export function PanelFrame({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const wide = useWide();
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (wide) titleRef.current?.focus();
  }, [wide]);
  if (!wide) {
    return (
      <Sheet open onClose={onClose} title={title}>
        <div data-fos-region="panel">{children}</div>
      </Sheet>
    );
  }
  return (
    <aside
      className={s.panel}
      aria-labelledby="fos-list-panel-title"
      data-fos-region="panel"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className={s.panelHead}>
        <h2 id="fos-list-panel-title" ref={titleRef} tabIndex={-1} className={cx(t.heading, s.panelTitle)}>
          {title}
        </h2>
        <button type="button" className={buttonClassName("text")} onClick={onClose}>
          やめる
        </button>
      </div>
      <div className={s.panelBody}>{children}</div>
    </aside>
  );
}
