// StateSlot（5つの状態の差し込み口、設計 2.5・1.4）。データを読む区画は全てここを通す。
// - 読み込み：300ms（delay-indicator）までは何も見せず、超えたら出来上がりと同じ大きさの骨組み（surface-sunk、動かさない・光らせない）。作り手は useDelayed を書かない
// - 空：EmptyState（0・名詞・Lamp・次の一手1つ）。区画の高さは骨組みと同じにしてずらさない
// - 誤り：区画の中に Lamp stop＋1文＋「もう一度」。画面全体を誤りにするのは page のときだけ
// - 一部：中身を出したまま、頭に Notice 1行＋次の一手1つ
// - いっぱい：中身。上限で切ったら下に overflow の1行
// 状態は区画ごとに持ち、data-fos-state に書く（画面の検査と審判が読む印。設計 4.3・D8）。
import type * as React from "react";
import { Action } from "./Action";
import { EmptyState, Lamp, Notice, buttonClassName, cx } from "./parts";
import s from "./StateSlot.module.css";
import t from "./type.module.css";
import type { SkeletonShape, SlotState, StateSlotProps } from "./types";

type Height = { compact: string; wide: string };

/** 骨組みの高さ（空と誤りの区画も同じ高さを取る。CLS 0） */
export function skeletonHeight(shape: SkeletonShape): Height {
  if ("rows" in shape) return { compact: `calc(var(--space-16) * ${shape.rows})`, wide: `calc(var(--space-12) * ${shape.rows})` };
  if ("facts" in shape) return { compact: `calc(var(--space-16) * ${shape.facts})`, wide: `calc(var(--space-12) * ${shape.facts})` };
  if ("fields" in shape) {
    const one = "(var(--space-4) + var(--space-2) + var(--layout-hit) + var(--space-6))";
    return { compact: `calc(${one} * ${shape.fields})`, wide: `calc(${one} * ${shape.fields})` };
  }
  if ("choices" in shape) {
    const cols = shape.columns ?? { wide: 4, compact: 2 };
    const one = "(var(--space-16) + var(--space-2))";
    return {
      compact: `calc(${one} * ${Math.ceil(shape.choices / Math.max(1, cols.compact))})`,
      wide: `calc(${one} * ${Math.ceil(shape.choices / Math.max(1, cols.wide))})`,
    };
  }
  if ("tiles" in shape) return { compact: "var(--fos-tile-h)", wide: "var(--fos-tile-h)" };
  // ヒーローの文字と主役の数字の所（390 は num-xl、1440 は num-hero の高さ）
  return { compact: "calc(var(--space-16) + var(--space-12))", wide: "calc(var(--space-16) * 3 + var(--space-8))" };
}

const minHeight = (shape: SkeletonShape): React.CSSProperties =>
  ({ "--fos-slot-min-compact": skeletonHeight(shape).compact, "--fos-slot-min-wide": skeletonHeight(shape).wide }) as React.CSSProperties;

const repeat = (n: number) => Array.from({ length: Math.max(0, Math.floor(n)) }, (_, i) => i);

/** 骨組み。出来上がりと同じ形・同じ大きさ。回る印・光る動き・「読み込み中です」の文は出さない */
export function Skeleton({ shape }: { shape: SkeletonShape }) {
  if ("rows" in shape) {
    return (
      <span className={s.rows} aria-hidden="true">
        {repeat(shape.rows).map((i) => (
          <span key={i} className={s.row}>
            <span className={cx(s.bone, s.boneShort)} />
            <span className={cx(s.bone, s.boneLong)} />
            <span className={cx(s.bone, s.boneShort, s.wideOnly)} />
          </span>
        ))}
      </span>
    );
  }
  if ("facts" in shape) {
    return (
      <span className={s.facts} aria-hidden="true">
        {repeat(shape.facts).map((i) => (
          <span key={i} className={s.fact}>
            <span className={cx(s.bone, s.boneLabel)} />
            <span className={cx(s.bone, s.boneLong)} />
          </span>
        ))}
      </span>
    );
  }
  if ("fields" in shape) {
    return (
      <span className={s.fields} aria-hidden="true">
        {repeat(shape.fields).map((i) => (
          <span key={i} className={s.field}>
            <span className={cx(s.bone, s.boneLabel)} />
            <span className={cx(s.bone, s.boneBox)} />
          </span>
        ))}
      </span>
    );
  }
  if ("choices" in shape) {
    const cols = shape.columns ?? { wide: 4, compact: 2 };
    return (
      <span className={s.choices} style={{ "--fos-cols-wide": cols.wide, "--fos-cols-compact": cols.compact } as React.CSSProperties} aria-hidden="true">
        {repeat(shape.choices).map((i) => (
          <span key={i} className={cx(s.bone, s.boneChoice)} />
        ))}
      </span>
    );
  }
  if ("tiles" in shape) {
    return (
      <span className={s.tiles} aria-hidden="true">
        {repeat(shape.tiles).map((i) => (
          <span key={i} className={cx(s.bone, s.boneTile)} />
        ))}
      </span>
    );
  }
  return (
    <span className={s.hero} aria-hidden="true">
      <span className={cx(s.bone, s.boneOnEarth, s.boneHead)} />
      <span className={cx(s.bone, s.boneOnEarth, s.boneSub)} />
    </span>
  );
}

/** 型の中で使う形の差し込み口（作り手は StateSlot を使う） */
export interface SlotOptions {
  /** 誤りの文を出さず Lamp stop と「もう一度」だけ（同じ画面の上の区画が文を出しているとき・タイルの中） */
  quiet?: boolean;
  /** 空のとき EmptyState の代わりに描く物（FaceHome の「0 件」など、型が決めた空の形） */
  empty?: React.ReactNode;
  /** 中身・骨組み・空・誤りを包む入れ物のクラス（TileGrid の方眼など。骨組みのタイルも同じ方眼に並ぶ） */
  wrap?: string;
  /** 誤りの形を包むクラス（TileGrid ではタイル1枚の形にして、盤の形を崩さない） */
  errorClass?: string;
  className?: string;
}

export function Slot<T>({ state, skeleton, page = false, children, quiet = false, empty, wrap, errorClass, className }: StateSlotProps<T> & SlotOptions) {
  const common = { "data-fos-slot": "", "data-fos-state": state.kind } as const;
  switch (state.kind) {
    case "loading":
      return (
        <div {...common} className={cx(s.slot, s.loading, page && s.page, className)} aria-busy="true" style={minHeight(skeleton)}>
          {wrap ? (
            <div className={wrap}>
              <Skeleton shape={skeleton} />
            </div>
          ) : (
            <Skeleton shape={skeleton} />
          )}
        </div>
      );
    case "empty":
      return (
        <div {...common} className={cx(s.slot, s.fill, page && s.page, className)} style={minHeight(skeleton)}>
          <div className={cx(s.in, wrap)}>
            {/* 画面全体の空（404・403）：数の 0 は出さない（何の数か分からないため）。Lamp・題・次の一手だけ。区画の空は EmptyState（0・名詞・Lamp） */}
            {page ? <PageEmpty state={state} /> : (empty ?? <EmptyBlock state={state} />)}
          </div>
        </div>
      );
    case "error":
      return (
        <div {...common} className={cx(s.slot, s.fill, page && s.page, className)} style={minHeight(skeleton)}>
          <div className={cx(s.in, wrap)}>
            {errorClass ? (
              <div className={errorClass}>
                <ErrorBody {...errorProps(state)} quiet={quiet} page={page} />
              </div>
            ) : (
              <ErrorBody {...errorProps(state)} quiet={quiet} page={page} />
            )}
          </div>
        </div>
      );
    case "partial":
    case "ready": {
      // 一部といっぱいは同じ形で描く（頭の Notice の場所・中身の入れ物を替えない）。30秒ごとの読み直しが失敗しても、表や本文を描き直さない
      const notice = state.kind === "partial" ? state.notice : null;
      const overflow = state.kind === "ready" ? state.overflow : undefined;
      return (
        <div {...common} className={cx(s.slot, className)}>
          <div className={s.noticeSlot}>
            {notice ? (
              <Notice status={notice.status ?? "caution"} className={s.notice}>
                <span className={s.noticeBody}>
                  <span>{notice.message}</span>
                  {notice.action ? <Action spec={notice.action} look="text" /> : null}
                </span>
              </Notice>
            ) : null}
          </div>
          <div className={cx(s.in, wrap)}>{children(state.data)}</div>
          {overflow ? (
            <p className={cx(t.bodySm, s.overflow)} data-fos-region="overflow">
              <span>{overflow.label}</span>
              {overflow.more ? <Action spec={overflow.more} look="text" /> : null}
            </p>
          ) : null}
        </div>
      );
    }
  }
}

/**
 * 空の形：EmptyState（0・名詞・Lamp）。次の一手が押す物（onClick）なら EmptyState の弱いボタン、
 * 行き先（href）なら同じ所に弱いボタンの形のリンク（EmptyState の action は onClick だけのため）
 */
export function EmptyBlock({ state, className }: { state: Extract<SlotState<unknown>, { kind: "empty" }>; className?: string }) {
  const a = state.action;
  const inline = a && !a.href && a.onClick && !a.confirm ? { label: a.label, onClick: a.onClick } : undefined;
  return (
    <div className={cx(s.empty, className)}>
      <EmptyState label={state.label} unit={state.unit} status={state.status ?? "idle"} action={inline} />
      {a && !inline ? (
        <span className={s.emptyAction}>
          <Action spec={a} look="quiet" />
        </span>
      ) : null}
    </div>
  );
}

type ErrorState = Extract<SlotState<unknown>, { kind: "error" }>;
type ErrorBodyProps = Omit<ErrorState, "kind"> & { quiet?: boolean; page?: boolean };
const errorProps = (e: ErrorState): Omit<ErrorState, "kind"> => ({ message: e.message, retry: e.retry, code: e.code, codeLabel: e.codeLabel, detail: e.detail, retryLabel: e.retryLabel, next: e.next });

/** 画面全体の空（題も出せないとき）：Lamp（既定 idle）・題（<h1>）・次の一手1つ（弱い）。0 の数は出さない（fos-layout 1.1.0） */
export function PageEmpty({ state }: { state: Extract<SlotState<unknown>, { kind: "empty" }> }) {
  return (
    <div className={s.error}>
      <Lamp status={state.status ?? "idle"} size="lg" ariaLabel={state.label} />
      <h1 className={cx(t.heading, s.errorText)}>{state.label}</h1>
      {state.action ? (
        <span className={s.errorActions}>
          <Action spec={state.action} look="quiet" />
        </span>
      ) : null}
    </div>
  );
}

/**
 * 誤りの形：Lamp stop＋1文（何が起きたか＋どうすればよいか）＋「もう一度」。入れた値は消さない（区画の中だけを替える）。
 * page（画面全体の誤り）だけ、題の下の1行（detail）と、「もう一度」の隣の弱い操作1つ（next）を出せる
 */
export function ErrorBody({ message, retry, code, codeLabel, detail, retryLabel, next, quiet = false, page = false }: ErrorBodyProps) {
  const full = page && !quiet;
  return (
    <div className={cx(s.error, quiet && s.errorQuiet)} role={quiet ? undefined : "alert"}>
      {quiet ? (
        <span className={cx(t.numLg, s.dash)} aria-hidden="true">
          ―
        </span>
      ) : null}
      <Lamp status="stop" size={page ? "lg" : "sm"} ariaLabel={quiet ? message : "止まっています"} />
      {quiet ? null : page ? <h1 className={cx(t.heading, s.errorText)}>{message}</h1> : <span className={cx(t.bodySm, s.errorText)}>{message}</span>}
      {full && detail ? <p className={cx(t.bodySm, s.errorDetail)}>{detail}</p> : null}
      {code ? (
        codeLabel ? (
          <span className={cx(t.bodySm, s.code)}>
            <span>{codeLabel}</span> <span className={cx(t.numSm, s.codeValue)}>{code}</span>
          </span>
        ) : (
          <span className={cx(t.numSm, s.code)}>{code}</span>
        )
      ) : null}
      {retry || (full && next) ? (
        <span className={s.errorActions}>
          {retry ? (
            <button type="button" className={buttonClassName(quiet ? "text" : "quiet")} onClick={retry}>
              {retryLabel ?? "もう一度"}
            </button>
          ) : null}
          {full && next ? <Action spec={next} look="quiet" /> : null}
        </span>
      ) : null}
    </div>
  );
}

/**
 * StateSlot：データを読む区画の差し込み口。型が中で使い、作り手は state と skeleton を渡すだけ。
 * 題も出せない画面全体の誤り・空（404・403・500）だけ page で AppShell の直下に置く（そのとき data-fos-type="StateSlot"）。
 */
export function StateSlot<T>(props: StateSlotProps<T>) {
  if (props.page) {
    return (
      <div className={cx(s.pageRoot, "fos-kind-work")} data-fos-type="StateSlot" data-fos-kind="work" data-fos-mode="work" data-fos-state={props.state.kind}>
        <Slot {...props} />
      </div>
    );
  }
  return <Slot {...props} />;
}

/** 状態からデータを取り出す（partial と ready のときだけ） */
export function slotData<T>(state: SlotState<T>): T | undefined {
  return state.kind === "ready" || state.kind === "partial" ? state.data : undefined;
}
