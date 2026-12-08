// 画面の型（FOS 第19版に足す節「画面の型」の案、決め 2026-10-22 D1〜D8「案のとおり」）の props の型。
// 形は設計（screen-types.md 1.5・2章）のとおり。設計に足した物は「（足した）」と書いた（どれも任意で、無くても設計どおりに動く）。
import type * as React from "react";
import type {
  AiWorkingProps,
  BlockTone,
  CardStackProps,
  EarthTone,
  MetricTileProps,
  NoticeProps,
  Status,
  StopPanelProps,
  TableColumn,
  TabsProps,
} from "./parts";

export type { BlockTone, EarthTone, NoticeProps, Status, TableColumn, TabsProps };

/** 業務（work）か顔（face）か。型が決め、作り手は選べない */
export type LayoutKind = "work" | "face";

/** 骨組みの型の名前（data-fos-type の値） */
export type LayoutTypeName = "ListPage" | "DetailPage" | "FormPage" | "Wizard" | "FaceHome" | "StateSlot";

// ── 1.5 全ての型で共通の形 ──

/** 押す物の中身。見た目（主・弱い・文字）は型が置き場所で決める。作り手は variant を渡さない */
export interface ActionSpec {
  /** 動詞で終える（「予約する」「保存する」） */
  label: string;
  /** 行き先（リンク）。onClick とどちらか */
  href?: string;
  onClick?: () => void;
  /** 返事を待っている */
  busy?: boolean;
  /** busy の間の言葉（「予約しています」） */
  busyLabel?: string;
  disabled?: boolean;
  /** 元に戻せない操作は必ず渡す（その場で2段の確かめ） */
  confirm?: ConfirmSpec;
  /**
   * （足した。fos-layout 1.1.0）href の行き先へ、画面を丸ごと読み直して移る（next/link にしない）。
   * ログインの入口（窓口 /auth/login に移る）と、エラーの後のホーム（壊れた画面の中の動きを使わない）だけ
   */
  reload?: boolean;
}
export interface ConfirmSpec {
  /** 何が起きるか＋元に戻せるか（ActionNote に出す1文） */
  note: string;
  /** 「取り消す」 */
  confirmLabel: string;
  /** 既定「やめる」 */
  cancelLabel?: string;
}

/** 区画の5つの状態 */
export type SlotState<T> =
  | { kind: "loading" }
  | { kind: "empty"; label: string; status?: "idle" | "done"; unit?: string; action?: ActionSpec }
  | {
      kind: "error";
      message: string;
      retry?: () => void;
      code?: string;
      /** （足した。fos-layout 1.1.0）page だけ：題の下の1行（どうすればよいか） */
      detail?: string;
      /** （足した。fos-layout 1.1.0）code の前の名詞（「エラーの番号」） */
      codeLabel?: string;
      /** （足した。fos-layout 1.1.0）「もう一度」の代わりの言葉（「もう一度読み込む」） */
      retryLabel?: string;
      /** （足した。fos-layout 1.1.0）page だけ：「もう一度」の隣の弱い操作1つ（「ホームへ戻る」） */
      next?: ActionSpec;
    }
  | { kind: "partial"; data: T; notice: { message: string; status?: "caution" | "stop"; action?: ActionSpec } }
  | { kind: "ready"; data: T; overflow?: { label: string; more?: ActionSpec } };

export type SlotKind = SlotState<unknown>["kind"];

/** 業務の要約の1つ（ListPage・DetailPage・FormPage の要約の段） */
export type SummaryItem =
  | { kind: "number"; label: string; value: number; unit?: string; sub?: string }
  | { kind: "gauge"; label: string; value: number; max: number; unit?: string; warnAt?: number }
  | { kind: "lamp"; label: string; status: Status; value: string };

/** 「名前：値」の1行（DetailPage・Wizard の完了） */
export interface Fact {
  /** 名詞（label 12px・ink-muted） */
  label: string;
  /** 文字か数字（body・ink） */
  value: React.ReactNode;
  /** 数字・日時・金額は true（font-mono・右寄せはしない） */
  mono?: boolean;
  /** 値の頭に Lamp sm */
  status?: Status;
  /** 「変える」（文字のボタン） */
  edit?: { label: string; href?: string; onClick?: () => void };
}
export interface FactGroup {
  title?: string;
  facts: Fact[];
}

/** 骨組みの形（出来上がりと同じ大きさにするため、作り手は形と数を渡す） */
export type SkeletonShape =
  | { rows: number }
  | { tiles: number }
  | { facts: number }
  | { fields: number }
  | { choices: number; columns?: { wide: number; compact: number } }
  | { block: "hero" };

// ── 2.1 AppShell ──

export interface NavItem {
  id: string;
  /** 名詞（「予約状況」） */
  label: string;
  href: string;
  /** 区切りの小見出し（「お店」） */
  group?: string;
  /** 未読などの件数（0 は出さない） */
  count?: number;
  /** compact の下の行き先に出す（4つまで。超えたら型が誤りにする） */
  pinned?: boolean;
}
export interface AppShellProps {
  variant?: "app" | "focus" | "public";
  product: { name: string; href: string };
  /** variant='app' のとき必須 */
  nav?: NavItem[];
  /** NavItem.id */
  current?: string;
  account?: { name: string; email: string; href: string; avatarUrl?: string | null };
  help?: { label: string; href: string };
  /** POST の行き先（form） */
  signOut?: { label: string; action: string };
  /** variant='focus' の「やめる」 */
  exit?: { label: string; href: string };
  /** （足した）区画 toast に出す Notice toast 1つ。wide は右下、compact は下の行き先の上の中央 */
  toast?: Pick<NoticeProps, "status" | "children" | "action" | "onClose"> | null;
  /** 骨組みの型1つ（ListPage|DetailPage|FormPage|Wizard|FaceHome|StateSlot） */
  children: React.ReactElement;
}

// ── 2.2 PageHeader ──

export interface PageHeaderProps {
  title: string;
  back?: { label: string; href: string };
  count?: number;
  status?: { status: Status; label: string };
  /** 3つまで */
  meta?: Array<{ value: string; mono?: boolean }>;
  primary?: ActionSpec;
  /** 2つまで見せ、残りは「その他の操作」 */
  secondary?: ActionSpec[];
  tabs?: TabsProps;
}

// ── 2.3 Section ──

export interface SectionProps<T = unknown> {
  /** 無いのは型の本文の最初の区画だけ */
  title?: string;
  /** 顔だけ */
  en?: string;
  count?: number;
  /** 文字のボタン1つ */
  action?: { label: string; href?: string; onClick?: () => void };
  span?: "main" | "side" | "full";
  boxed?: boolean;
  state?: SlotState<T>;
  /** state を渡すとき必須 */
  skeleton?: SkeletonShape;
  children: React.ReactNode | ((data: T) => React.ReactNode);
}

// ── 2.4 Tile・TileGrid ──

export interface TileProps {
  /** heading（業務）。顔の数字のタイルは MetricTile が見出しを持つ */
  title?: string;
  /** 顔だけ。「(01)」 */
  index?: string;
  /** 顔だけ。業務では型が surface に固定 */
  tone?: BlockTone;
  /** wide の列の数 */
  span?: 1 | 2 | 3 | 4;
  href?: string;
  onSelect?: () => void;
  selected?: boolean;
  children: React.ReactNode;
}
export interface TileGridProps<T = unknown> {
  /** 既定は設計 2.4 の表（業務 wide 4・compact 2、顔 wide 4・compact 1） */
  columns?: { wide: 2 | 3 | 4; compact: 1 | 2 };
  state?: SlotState<T>;
  skeletonTiles?: number;
  children: React.ReactNode | ((data: T) => React.ReactNode);
}

// ── 2.5 StateSlot ──

export interface StateSlotProps<T> {
  state: SlotState<T>;
  skeleton: SkeletonShape;
  /** 画面全体の誤り・空（題も出せないとき）だけ true */
  page?: boolean;
  children: (data: T) => React.ReactNode;
}

// ── 2.6 ListPage ──

export interface ListColumn<R> extends TableColumn<R> {
  /** compact での出し方。1 は 2列まで */
  priority: 1 | 2 | 3;
}
export interface ListFilter {
  id: string;
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}
export interface ListPageProps<R> {
  header: PageHeaderProps;
  /** 0〜4 */
  summary?: SlotState<SummaryItem[]>;
  /** （足した）summary の読み込み中のタイルの数（既定 3）。出来上がりと同じ数にすると 390 でもずれない */
  summarySkeleton?: number;
  /** 範囲の切り替え */
  scope?: TabsProps;
  /** 3つまで */
  filters?: ListFilter[];
  search?: { label: string; value: string; onChange: (v: string) => void; onSubmit: () => void };
  /** 「12:40 時点」 */
  asOf?: { at: string; stale?: boolean; onReload?: () => void };
  list: {
    columns: ListColumn<R>[];
    state: SlotState<R[]>;
    rowKey: (row: R) => string;
    /** 行を開く。onRowSelect とどちらか */
    rowHref?: (row: R) => string;
    /** panel を開く */
    onRowSelect?: (row: R) => void;
    /** 日にちの見出し */
    groupBy?: (row: R) => string;
    highlight?: (row: R) => boolean;
    skeletonRows?: number;
    /** 表の名前（読み上げ） */
    caption: string;
  };
  panel?: { open: boolean; title: string; onClose: () => void; children: React.ReactNode } | null;
}

// ── 2.7 DetailPage ──

export interface DetailActions {
  primary?: ActionSpec;
  secondary?: ActionSpec;
  note?: string;
  /** （足した）操作の失敗（設計 2.7 の誤り「actions の上に Lamp stop＋文」）。390 では下の帯の中、ボタンのすぐ上に出る。version_conflict は action に「読み直す」 */
  error?: { message: string; action?: ActionSpec } | null;
}
export interface DetailPageProps<T> {
  title: string;
  /** 戻る。プロダクトのタブと道すじが同じ所へ戻す画面（関所）では省く（二重にしない。カード UD） */
  back?: { label: string; href: string };
  state: SlotState<T>;
  status?: (d: T) => { status: Status; label: string };
  meta?: (d: T) => Array<{ value: string; mono?: boolean }>;
  /** 1〜3 */
  summary?: (d: T) => SummaryItem[];
  main: (d: T) => Array<FactGroup | React.ReactElement<SectionProps>>;
  side?: (d: T) => FactGroup[];
  /** null で出さない */
  actions?: (d: T) => DetailActions | null;
  result?: Pick<NoticeProps, "status" | "children"> | null;
  /** 読む画面（ヘルプ・書類）：main を layout-read に、summary は任意 */
  read?: boolean;
  /** （足した）読み込み中の骨組みの数（既定：要約 3・名前と値 6）。読む画面では要約の骨組みを出さない */
  skeleton?: { summary?: number; facts?: number };
}

// ── 2.8 FormPage ──

/** Field などだけ */
export interface FormSection {
  id: string;
  /** （fos-layout 1.1.0 から、最初の区画だけ省ける。Section の題が無いのは本文の最初の区画だけ） */
  title?: string;
  children: React.ReactNode;
}
export interface FormPageProps<T = unknown> {
  title: string;
  back?: { label: string; href: string };
  /** 今の値 */
  state: SlotState<T>;
  summary?: (d: T) => SummaryItem[];
  sections: (d: T) => FormSection[];
  /** 変えた所の数 */
  dirty: number;
  errors?: Array<{ fieldId: string; label: string }>;
  conflict?: { message: string; onReload: () => void } | null;
  submit: { label: string; busyLabel: string; busy: boolean; onSubmit: () => void; note?: string };
  cancel?: { label: string; href?: string; onClick?: () => void };
  result?: Pick<NoticeProps, "status" | "children"> | null;
  /** （足した）初めて使う（state が empty）ときに欄を出す元の値。渡すと EmptyState の下に欄を出したままにする */
  blank?: T;
  /** （足した）読み込み中の骨組みの数（既定：要約 0・欄 4） */
  skeleton?: { summary?: number; fields?: number };
}

// ── 2.9 Wizard ──

export interface WizardStep<T = unknown> {
  id: string;
  title: string;
  state: SlotState<T>;
  skeleton: SkeletonShape;
  advance: "onSelect" | "button";
  /** ChoiceGroup（components/fos/Choice）・Field・Fact だけ */
  body: (d: T) => React.ReactNode;
  /** advance='button' のとき必須 */
  next?: ActionSpec;
  back?: { label: string; onClick: () => void };
  notice?: { message: string; status?: "caution" | "stop" } | null;
}
export interface WizardDone {
  /** 「確定」 */
  status: { status: "done"; label: string };
  /** 「11月2日（月）10:00」 */
  lead: string;
  /** 「カット · 60分」 */
  sub: string;
  /** 既定 sand */
  tone?: EarthTone;
  facts: Fact[];
  primary: ActionSpec;
  secondary?: ActionSpec;
}
export interface WizardProps {
  /** 画面の名前（読み上げ・タブの題） */
  title: string;
  /** 2〜5（完了を含む） */
  steps: Array<{ id: string; label: string }>;
  current: string;
  carry?: Fact[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- 段ごとにデータの形が違う（設計 2.9 のとおり）
  step: WizardStep<any>;
  /** 渡すと完了の段（顔）を描く */
  done?: WizardDone | null;
  exit: { label: string; href: string };
}

// ── 2.10 FaceHome ──

export type FaceTile =
  | ({ kind: "metric"; span?: 1 | 2 | 3 | 4 } & Omit<MetricTileProps, "className">)
  | { kind: "gauge"; span?: 1 | 2; title: string; sub?: string; index?: string; value: number; max: number; unit?: string; warnAt?: number }
  | ({ kind: "stack"; span?: 2 | 3 | 4 } & Omit<CardStackProps, "className">)
  | ({ kind: "ai"; span?: 2 | 3 | 4 } & Omit<AiWorkingProps, "size" | "className">);

export interface StreamItem {
  id: string;
  status: Status;
  text: string;
  at: string;
  href?: string;
}
export interface FaceHomeProps {
  variant?: "home" | "gate";
  hero: {
    tone: EarthTone;
    /** @deprecated 第19版から描かない（日本語の見出しに英字を重ね書きしない） */
    en?: string;
    lead: React.ReactNode;
    sub?: React.ReactNode;
    /** gate では渡さない */
    metric?: SlotState<{ value: number; unit?: string; label: string }>;
    action: ActionSpec & { form: "disc" | "button" };
    /** gate の1行だけ */
    note?: string;
    /** （足した。fos-layout 1.1.0）gate だけ：主の操作のすぐ上に出す知らせ（ログインできなかった理由の Notice stop の1行）。画面で決まる物なので部品を渡す */
    alert?: React.ReactNode;
    pattern?: "golden" | "halftone" | "grid" | null;
  };
  /** 0〜6 */
  board?: SlotState<FaceTile[]>;
  stop?: Omit<StopPanelProps, "screen"> | null;
  stream?: { title: string; state: SlotState<StreamItem[]>; more?: { label: string; href: string } };
}
