"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { rovingIndex } from "../_internal/keys";
import { cx, formatNumber } from "../_internal/util";
import styles from "./Tabs.module.css";

export { FOS_TABS_VERSION } from "./version";

export type TabItem = {
  id: string;
  /** 名詞で短く（用語集の言葉） */
  label: string;
  /** 件数（font-mono の丸い印で右に） */
  count?: number;
};

export type TabsProps = {
  /** 1列に 2〜6 個。それより多いときは画面を分ける */
  items: TabItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  /** 並びの読み上げの名前（「記録」） */
  ariaLabel: string;
  /** タブとパネルをつなぐ id の頭（画面の中で重ならない名前。例「records」）。TabPanel にも同じ物を渡す */
  idPrefix: string;
  className?: string;
};

/** タブとパネルの id（Tabs と TabPanel で同じ頭を使う） */
export const tabIds = (prefix: string, id: string) => ({ tab: `${prefix}-tab-${id}`, panel: `${prefix}-panel-${id}` });

const safe = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "");

/**
 * 同じ場所の中身を切り替える見出しの並び（DS v18 Tabs）。選んだ物に ink の 2px の下線。色の面は使わない。
 * キー：左右の矢印で隣へ（端から端へ回る）、Home・End で端へ。移ると選ぶ（role="tablist"、焦点は選んだ物だけが Tab で入る）。
 * 中身（パネル）は使う側が TabPanel で描く。タブの中で別の画面へ飛ばさない。
 */
export function Tabs({ items, value, defaultValue, onChange, ariaLabel, idPrefix, className }: TabsProps) {
  const prefix = safe(idPrefix);
  const [inner, setInner] = useState(defaultValue ?? items[0]?.id);
  const current = value ?? inner;
  const listRef = useRef<HTMLDivElement>(null);

  const pick = (id: string) => {
    if (value === undefined) setInner(id);
    onChange?.(id);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = items.findIndex((t) => t.id === current);
    const n = rovingIndex(e.key, i, items.length, "horizontal");
    if (n === null) return;
    e.preventDefault();
    const next = items[n];
    if (!next) return;
    pick(next.id);
    listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[n]?.focus();
  };

  return (
    <div ref={listRef} className={cx(styles.tabs, className)} role="tablist" aria-label={ariaLabel} onKeyDown={onKeyDown} data-fos="Tabs">
      {items.map((t) => {
        const selected = t.id === current;
        const ids = tabIds(prefix, safe(t.id));
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={ids.tab}
            aria-selected={selected}
            aria-controls={ids.panel}
            tabIndex={selected ? 0 : -1}
            className={cx(styles.tab, selected && styles.selected)}
            onClick={() => pick(t.id)}
          >
            <span>{t.label}</span>
            {t.count != null ? <span className={styles.count}>{formatNumber(t.count)}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

export type TabPanelProps = {
  /** Tabs に渡したのと同じ頭 */
  idPrefix: string;
  /** このパネルのタブの id */
  id: string;
  /** 選んでいるか（選んでいないパネルは hidden） */
  selected: boolean;
  children?: ReactNode;
  className?: string;
};

/** タブの中身。role="tabpanel"、タブの名前で読み上げ、焦点が入る（中に押せる物が無くても読める） */
export function TabPanel({ idPrefix, id, selected, children, className }: TabPanelProps) {
  const ids = tabIds(safe(idPrefix), safe(id));
  return (
    <div role="tabpanel" id={ids.panel} aria-labelledby={ids.tab} tabIndex={0} hidden={!selected} className={cx(styles.panel, className)}>
      {children}
    </div>
  );
}
