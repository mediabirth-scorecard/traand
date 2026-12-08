// 画面の型が読む FOS の部品の入口（ここ1か所）。部品は components/fos/<部品>/（計画の PR-2a・PR-2b）。
// 型のファイルは部品をここからだけ読む。部品の形が変わったら、ここで合わせる（型のファイルは触らない）。
export { Lamp, STATUS_NAME } from "../../Lamp";
export { Notice } from "../../Notice";
export { EmptyState } from "../../EmptyState";
export { BigNumber } from "../../BigNumber";
export { Gauge, gaugeSpoken, gaugeTone } from "../../Gauge";
export { Tabs } from "../../Tabs";
export { HeroHeadline } from "../../HeroHeadline";
export { MetricTile } from "../../MetricTile";
export { ActionDisc } from "../../ActionDisc";
export { StopPanel } from "../../StopPanel";
export { CardStack } from "../../CardStack";
export { AiWorking } from "../../AiWorking";
export { DotField } from "../../DotField";
export { Sheet } from "../../Sheet";
export { Table } from "../../Table";
export { Field, SelectField } from "../../Field";
export { fosPrimaryProps } from "../../Button";
export { isSignalTone, toneClassName } from "../../_internal/tone";
export { formatNumber } from "../../_internal/util";
export { FACE_ONLY_PARTS } from "../../rules";
export type { Status } from "../../Lamp";
export type { TabsProps } from "../../Tabs";
export type { NoticeProps } from "../../Notice";
export type { TableColumn } from "../../Table";
export type { MetricTileProps } from "../../MetricTile";
export type { CardStackProps } from "../../CardStack";
export type { AiWorkingProps } from "../../AiWorking";
export type { StopPanelProps } from "../../StopPanel";
export type { BlockTone, EarthTone } from "../../_internal/tone";

import { buttonClassName as fosButtonClassName } from "../../Button";

export const cx = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(" ");

/** 型が置き場所で決める押す物の見た目（主・弱い・文字）。作り手は選ばない */
export type ButtonVariant = "primary" | "quiet" | "text";
export function buttonClassName(variant: ButtonVariant, size: "md" | "sm" = "md", className?: string) {
  return cx(fosButtonClassName({ variant, size }), className);
}
