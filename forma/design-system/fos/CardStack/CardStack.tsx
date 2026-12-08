"use client";

import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { Button } from "../Button/Button";
import { RadialMark } from "../RadialMark/RadialMark";
import { toneClassName, type BlockTone } from "../_internal/tone";
import { useMarkNew } from "../_internal/useMarkNew";
import { cx, formatNumber } from "../_internal/util";
import styles from "./CardStack.module.css";

export { FOS_CARD_STACK_VERSION } from "./version";

export type StackItem = {
  id: string;
  title: string;
  /** 上の小さいラベル */
  label?: string;
  value?: number;
  unit?: string;
  /** 土の地（khaki 既定・sand・sage・olive・clay）か差し色（束に1枚まで）。状態の色の面は使わない */
  tone?: BlockTone;
  index?: string;
  /** 作っている途中（右上に RadialMark。束の中で作業中は1枚だけ） */
  working?: boolean;
  done?: number;
  total?: number;
  children?: ReactNode;
};

export type CardStackProps = {
  /** 8枚まで（多いときは Table） */
  items: StackItem[];
  title?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onToggle?: (open: boolean) => void;
  /** カードの高さ（既定 168） */
  cardHeight?: number;
  /** 広げたときのカードの間（既定 88） */
  step?: number;
  labels?: { open?: string; close?: string };
  className?: string;
};

const PEEK = 12;

/** カード i の位置と縮み（後ろほど 3% ずつ小さく、4段まで）。広げると step ずつ下へ */
export function stackLayout(n: number, open: boolean, cardHeight = 168, step = 88) {
  const height = n ? (open ? (n - 1) * step + cardHeight : (n - 1) * PEEK + cardHeight) : 0;
  const cards = Array.from({ length: n }, (_, i) => {
    const depth = n - 1 - i;
    return { y: open ? i * step : i * PEEK, scale: open ? 1 : 1 - Math.min(depth, 4) * 0.03, order: open ? i : depth };
  });
  return { height, cards };
}

/**
 * 重なったカードの束（DS v18 CardStack）。人が「広げる」「たたむ」を押したときだけ広がり・たたむ（aria-expanded）。
 * 勝手に広がらない・ホバーで広げない・揺らさない。新しいカードはその1枚だけが上から dur-stack で着く。
 */
export function CardStack({ items, title, open: openProp, defaultOpen = false, onToggle, cardHeight = 168, step = 88, labels, className }: CardStackProps) {
  const [inner, setInner] = useState(defaultOpen);
  const open = openProp ?? inner;
  const listId = `fos-stack-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const listRef = useMarkNew<HTMLUListElement>(items.map((i) => i.id), styles.isNew);
  const n = items.length;
  const layout = stackLayout(n, open, cardHeight, step);
  const toggle = () => {
    if (openProp === undefined) setInner(!open);
    onToggle?.(!open);
  };
  return (
    <div role="group" className={cx(styles.stack, open && styles.open, className)} aria-label={title} data-fos="CardStack">
      <div className={styles.head}>
        {title ? <span className={styles.title}>{title}</span> : null}
        <span className={styles.index}>({n})</span>
        {n > 1 ? (
          <span className={styles.toggle}>
            <Button variant="quiet" size="sm" onClick={toggle} aria-expanded={open} aria-controls={listId}>
              {open ? (labels?.close ?? "たたむ") : (labels?.open ?? "広げる")}
            </Button>
          </span>
        ) : null}
      </div>
      <ul ref={listRef} id={listId} className={styles.list} style={{ height: `${layout.height}px` }}>
        {items.map((it, i) => {
          const c = layout.cards[i] ?? { y: 0, scale: 1, order: 0 };
          const slot = {
            height: `${cardHeight}px`,
            zIndex: i + 1,
            transform: `translateY(${c.y}px) scale(${c.scale})`,
            transitionDelay: `calc(var(--stagger-card) * ${c.order})`,
          } as CSSProperties;
          return (
            // たたんだときの後ろのカードは上端しか見えないので、中の押せる物に Tab で入らない（inert。WCAG 2.4.11）
            <li key={it.id} data-id={it.id} className={styles.slot} style={slot} inert={!open && i < n - 1 ? true : undefined}>
              <div className={cx(styles.card, toneClassName(it.tone ?? "khaki"))}>
                <div className={styles.top}>
                  {it.label ? <span className={styles.label}>{it.label}</span> : <span />}
                  {it.working ? (
                    <RadialMark state="work" total={it.total ?? 5} done={it.done ?? 0} size={20} label={it.title} />
                  ) : it.index ? (
                    <span className={styles.index}>{it.index}</span>
                  ) : null}
                </div>
                <div className={styles.row}>
                  <span className={styles.name}>{it.title}</span>
                  {it.value != null ? (
                    <span className={styles.value}>
                      {formatNumber(it.value)}
                      {it.unit ? <span className={styles.unit}>{it.unit}</span> : null}
                    </span>
                  ) : null}
                </div>
                {it.children ? <div className={styles.body}>{it.children}</div> : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
