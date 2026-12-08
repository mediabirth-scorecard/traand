// 業務の要約の段（SummaryItem を業務のタイルに並べる。ListPage・DetailPage・FormPage が使う）。
// 第19版：業務の画面では大きな数字（BigNumber）と計器（Gauge）を使わない（FINIS 2026-10-27 の3）。
// number は数字の段 num-md（18px・Plex の等幅数字）と単位、gauge は「1,240 / 3,000円」と細い棒（role=meter）、lamp は Lamp＋値。
// 中くらいの数字を5つ以上並べない（型が数を限る）。件数だけなら、要約を置かずタブの横の数字にする
import { cx, formatNumber, gaugeSpoken, gaugeTone, Lamp } from "./parts";
import { Tile, TileGrid } from "./Tile";
import s from "./blocks.module.css";
import t from "./type.module.css";
import { upTo } from "./guard";
import type { SlotState, SummaryItem } from "./types";

export function SummaryTile({ item }: { item: SummaryItem }) {
  if (item.kind === "number") {
    return (
      <Tile>
        {/* 読み上げは「ラベル 数字単位 補足」の1つ（前の BigNumber と同じ言葉） */}
        <span className={s.statGroup} role="img" aria-label={[item.label, `${formatNumber(item.value)}${item.unit ?? ""}`, item.sub].filter(Boolean).join(" ")}>
          <span className={cx(t.label, s.muted)} aria-hidden="true">
            {item.label}
          </span>
          <span className={s.stat} aria-hidden="true">
            <span className={s.statNum}>{formatNumber(item.value)}</span>
            {item.unit ? <span className={s.statUnit}>{item.unit}</span> : null}
            {item.sub ? <span className={cx(s.statUnit, s.muted)}>{item.sub}</span> : null}
          </span>
        </span>
      </Tile>
    );
  }
  if (item.kind === "gauge") {
    const max = item.max > 0 ? item.max : 1;
    const value = Math.max(0, item.value);
    const tone = gaugeTone(value, max, item.warnAt);
    const ratio = Math.min(value / max, 1);
    return (
      <Tile>
        <span className={cx(t.label, s.muted)}>{item.label}</span>
        <span className={s.stat}>
          <span className={s.statNum}>{formatNumber(value)}</span>
          <span className={cx(s.statUnit, s.muted)}>
            / {formatNumber(item.max)}
            {item.unit ?? ""}
          </span>
        </span>
        <span
          className={s.bar}
          role="meter"
          aria-label={item.label}
          aria-valuemin={0}
          aria-valuemax={item.max}
          aria-valuenow={value}
          aria-valuetext={gaugeSpoken({ value, max: item.max, unit: item.unit })}
          data-fos-tone={tone ?? undefined}
        >
          <span className={s.barFill} style={{ "--fos-ratio": ratio } as React.CSSProperties} />
        </span>
      </Tile>
    );
  }
  return (
    <Tile>
      <span className={cx(t.label, s.muted)}>{item.label}</span>
      <span className={s.lampValue}>
        <Lamp status={item.status} size="sm" ariaLabel={item.value} />
        <span className={t.heading}>{item.value}</span>
      </span>
    </Tile>
  );
}

/** 要約の列の数：出来上がりのタイルの数（2〜4）。読み込み中は骨組みの数（作り手は出来上がりと同じ数を渡す） */
export const summaryColumns = (n: number) => ({ wide: Math.min(4, Math.max(2, n)) as 2 | 3 | 4, compact: 2 as const });
const cols = summaryColumns;

/** 要約の段。state が無いとき（データの中から作る DetailPage・FormPage）は items をそのまま並べる */
export function Summary({ state, items, max, skeletonTiles = 3 }: { state?: SlotState<SummaryItem[]>; items?: SummaryItem[]; max: number; skeletonTiles?: number }) {
  if (state) {
    return (
      <div className={s.summary} data-fos-region="summary">
        <TileGrid state={state} skeletonTiles={skeletonTiles} columns={cols(state.kind === "ready" || state.kind === "partial" ? Math.min(max, state.data.length) : skeletonTiles)}>
          {(list: SummaryItem[]) => upTo(list, max, "要約").map((it) => <SummaryTile key={it.label} item={it} />)}
        </TileGrid>
      </div>
    );
  }
  const list = upTo(items, max, "要約");
  if (list.length === 0) return null;
  return (
    <div className={s.summary} data-fos-region="summary">
      <TileGrid columns={cols(list.length)}>
        {list.map((it) => (
          <SummaryTile key={it.label} item={it} />
        ))}
      </TileGrid>
    </div>
  );
}
