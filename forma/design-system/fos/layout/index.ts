// 画面の型（FOS 第19版に足す節「画面の型」の案。決め 2026-10-22 D1〜D8「案のとおり」）。
// 画面は必ず骨組みの型を1つ使って組む：AppShell の中に ListPage・DetailPage・FormPage・Wizard・FaceHome・StateSlot page のどれか1つ。
// 区画の部品（PageHeader・Section・Tile・TileGrid・StateSlot）は骨組みの型の中で使う。型そのものはプロダクトで書き換えない。
import type * as React from "react";
import { Tile as TileImpl } from "./Tile";
import { PageHeader as PageHeaderImpl } from "./PageHeader";
import type { PageHeaderProps, TileProps } from "./types";

export { FOS_LAYOUT_VERSION } from "./version";
export { AppShell } from "./AppShell";
export { ListPage } from "./ListPage";
export { DetailPage } from "./DetailPage";
export { FormPage } from "./FormPage";
export { Wizard } from "./Wizard";
export { FaceHome } from "./FaceHome";
export { Section } from "./Section";
export { TileGrid } from "./Tile";
export { StateSlot, skeletonHeight } from "./StateSlot";
export { FosLayoutError } from "./guard";
export { auditScreen, FACE_MARKERS, type AuditExpect } from "./audit";

/** タイル（作り手が渡せるのは設計 2.4 の props だけ） */
export const Tile: (props: TileProps) => React.ReactElement = TileImpl;
/** 業務の題の段（型が描く。作り手は型に props を渡す） */
export const PageHeader: (props: PageHeaderProps) => React.ReactElement = PageHeaderImpl;

export type * from "./types";
