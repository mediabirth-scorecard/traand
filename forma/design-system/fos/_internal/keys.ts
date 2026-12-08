// キーボードで並びの中を移る決まり（Tabs と Choice の radio）。WAI-ARIA の Authoring Practices のとおり：
// 矢印で隣へ（端から端へ回る）、Home で最初、End で最後。横だけの並び（タブ）は上下の矢印を使わない。

export type Orientation = "horizontal" | "both";

/** 押したキーで移る先の番号。動かないキーなら null */
export function rovingIndex(key: string, current: number, count: number, orientation: Orientation = "both"): number | null {
  if (count <= 0) return null;
  const at = current < 0 ? 0 : current;
  const next = key === "ArrowRight" || (orientation === "both" && key === "ArrowDown");
  const prev = key === "ArrowLeft" || (orientation === "both" && key === "ArrowUp");
  if (next) return (at + 1) % count;
  if (prev) return (at - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/** 選び方。pointer＝押した／key＝Enter・Space／arrow＝矢印で移った（radio は移ると選ぶ） */
export type SelectVia = "pointer" | "key" | "arrow";
