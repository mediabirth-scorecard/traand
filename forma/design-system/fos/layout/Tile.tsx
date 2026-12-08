// Tile と TileGrid（タイルと 8px の方眼、設計 2.4）。計器・数字・選ぶ物を盤に並べる所。業務では要約の段、顔では盤。
// 業務と顔で面・角・内側・間・列が替わる。どちらかは型が根に付ける印（fos-kind-work・fos-kind-face）で決まり、作り手は選ばない。
// - 押せるタイル（href か onSelect）：ホバーで surface-sunk、焦点の輪、高さ 44px 以上、selected は ink の 2px の枠（色ではなく線で）
// - タイルの中にタイルを入れない。状態をタイルの面の色で伝えない（止まりは StopPanel）
import Link from "next/link";
import type * as React from "react";
import { cx, isSignalTone, toneClassName } from "./parts";
import { EmptyBlock, Slot } from "./StateSlot";
import s from "./blocks.module.css";
import t from "./type.module.css";
import type { SlotState, TileGridProps, TileProps } from "./types";

/** （型の中だけ）compact で1列を丸ごと取る（Gauge のタイル） */
type TileInner = TileProps & { full?: boolean; className?: string; label?: string };

export function Tile({ title, index, tone, span = 1, href, onSelect, selected, children, full, className, label }: TileInner) {
  const style = { "--fos-span": span } as React.CSSProperties;
  const cls = cx(s.tile, tone && toneClassName(tone), tone && s.toned, (href || onSelect) && s.tilePress, selected && s.tileSelected, className);
  const head =
    title || index ? (
      <span className={s.tileHead}>
        {title ? <span className={cx(t.heading, t.clip)}>{title}</span> : null}
        {index ? <span className={cx(t.indexLabel, s.tileIndex)}>{index}</span> : null}
      </span>
    ) : null;
  // 面の色の印（data-fos-tone）と、差し色の印（data-fos-signal。「差し色は2枚まで」の検査が数える）
  const common = {
    className: cls,
    style,
    "data-fos-tile": "",
    "data-fos-full": full ? "" : undefined,
    "data-fos-tone": tone,
    "data-fos-signal": isSignalTone(tone) ? tone : undefined,
  } as const;
  if (href) {
    return (
      <Link href={href} {...common} aria-current={selected ? "true" : undefined} aria-label={label}>
        {head}
        {children}
      </Link>
    );
  }
  if (onSelect) {
    return (
      <button type="button" {...common} onClick={onSelect} aria-pressed={selected ?? false} aria-label={label}>
        {head}
        {children}
      </button>
    );
  }
  return (
    <div {...common}>
      {head}
      {children}
    </div>
  );
}

export function TileGrid<T = unknown>({ columns, state, skeletonTiles = 3, children }: TileGridProps<T>) {
  const style = (columns ? { "--fos-grid-wide": columns.wide, "--fos-grid-compact": columns.compact } : {}) as React.CSSProperties;
  if (state) {
    return (
      <div className={s.gridSlot} style={style} data-fos-region="tiles">
        <Slot state={state} skeleton={{ tiles: skeletonTiles }} wrap={s.grid} errorClass={s.errorTile} quiet empty={<EmptyTile state={state} />}>
          {(d: T) => (typeof children === "function" ? children(d) : children)}
        </Slot>
      </div>
    );
  }
  return (
    <div className={cx(s.grid, s.gridSlot)} style={style} data-fos-region="tiles">
      {typeof children === "function" ? null : children}
    </div>
  );
}

/** 空はタイルを消さず、EmptyState（0）を1枚 */
function EmptyTile<T>({ state }: { state: SlotState<T> }) {
  if (state.kind !== "empty") return null;
  return (
    <EmptyBlock className={s.emptyTile} state={state} />
  );
}
