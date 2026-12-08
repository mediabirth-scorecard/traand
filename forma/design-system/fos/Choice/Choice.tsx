"use client";

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react";
import { Lamp } from "../Lamp/Lamp";
import { rovingIndex, type SelectVia } from "../_internal/keys";
import { cx } from "../_internal/util";
import styles from "./Choice.module.css";

export { FOS_CHOICE_VERSION } from "./version";
export type { SelectVia } from "../_internal/keys";

/** 選ぶ物1つ。選べない物は出さない（灰色で並べない） */
export type ChoiceItem = {
  value: string;
  /** 名前（「カット」「10:00」）。body・太さ 500 */
  label: string;
  /** 付けたり（「シャンプー込み」）。body-sm・ink-muted */
  meta?: string[];
  /** 等幅の数字（「60 分 · 4,400 円」）。num-md */
  figure?: string;
};

export type ChoiceSection = { label: string; items: ChoiceItem[] };

type GroupBase = {
  /** 並びの名前（radiogroup・group の読み上げの名前。見せる題が段の題にあるときは labelHidden） */
  label: string;
  labelHidden?: boolean;
  /** 選ぶ物。午前・午後のように分けるときは sections */
  items?: ChoiceItem[];
  sections?: ChoiceSection[];
  /** list＝1列／grid＝方眼（columns の数）／strip＝日にちの帯（並びの中だけ横に送る） */
  layout?: "list" | "grid" | "strip";
  /** grid の列の数。wide＝720px より広い画面、compact＝狭い画面 */
  columns?: { wide: 2 | 3 | 4 | 7; compact: 1 | 2 | 3 | 5 };
  /** 渡すと、選んだ値をフォームに送る隠しの input を置く */
  name?: string;
  /** 誤りの文（「メニューを選んでください」ではなく「何が起きたか＋どうすればよいか」） */
  error?: string;
  className?: string;
};

/** radio：1つだけ選ぶ（role="radiogroup"）。矢印で移ると選ぶ。onChange の via で、押した・Enter/Space・矢印を分けられる */
export type ChoiceRadioProps = GroupBase & {
  type?: "radio";
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string, via: SelectVia) => void;
};

/** check：いくつでも選ぶ（role="group" の中の role="checkbox"）。Tab で1つずつ移り、Space で入れ切り */
export type ChoiceCheckProps = GroupBase & {
  type: "check";
  value?: string[];
  defaultValue?: string[];
  onChange?: (value: string[], via: SelectVia) => void;
};

export type ChoiceGroupProps = ChoiceRadioProps | ChoiceCheckProps;

/** 全ての選ぶ物を、並んだ順に */
export function choiceItems(props: Pick<GroupBase, "items" | "sections">): ChoiceItem[] {
  return props.sections ? props.sections.flatMap((s) => s.items) : (props.items ?? []);
}

/** radio の Tab で入る1つ：選んだ物、無ければ最初の物 */
export function choiceTabStop(values: readonly string[], selected: string | null | undefined): string | null {
  if (selected != null && values.includes(selected)) return selected;
  return values[0] ?? null;
}

/** check の入れ切り */
export function toggleValue(values: readonly string[], v: string): string[] {
  return values.includes(v) ? values.filter((x) => x !== v) : [...values, v];
}

/**
 * 選ぶ物の並び（第19版に足す案：画面の型の設計 2.9・D2）。押せるタイル（surface・radius-sm・高さ 44px 以上）を並べる。
 * 選んだ物は ink の 2px の枠と Lamp done（色ではなく線と形で）。radio と check の2つの形。
 */
export function ChoiceGroup(props: ChoiceGroupProps) {
  const { label, labelHidden = false, layout = "list", columns, name, error, className } = props;
  const isCheck = props.type === "check";
  const all = choiceItems(props);
  const values = all.map((i) => i.value);
  const auto = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const labelId = `fos-choice-${auto}-label`;
  const errorId = `fos-choice-${auto}-err`;
  const groupRef = useRef<HTMLDivElement>(null);

  const [radioState, setRadioState] = useState<string | null>(!isCheck ? ((props as ChoiceRadioProps).defaultValue ?? null) : null);
  const [checkState, setCheckState] = useState<string[]>(isCheck ? ((props as ChoiceCheckProps).defaultValue ?? []) : []);
  const radioValue = !isCheck ? ((props as ChoiceRadioProps).value !== undefined ? (props as ChoiceRadioProps).value : radioState) : null;
  const checkValue = isCheck ? ((props as ChoiceCheckProps).value ?? checkState) : [];

  const select = (v: string, via: SelectVia) => {
    if (isCheck) {
      const p = props as ChoiceCheckProps;
      const next = toggleValue(checkValue, v);
      if (p.value === undefined) setCheckState(next);
      p.onChange?.(next, via);
    } else {
      const p = props as ChoiceRadioProps;
      if (p.value === undefined) setRadioState(v);
      p.onChange?.(v, via);
    }
  };

  const tabStop = isCheck ? null : choiceTabStop(values, radioValue);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isCheck) return;
    const current = values.indexOf((e.target as HTMLElement).dataset.value ?? "");
    const n = rovingIndex(e.key, current, values.length);
    if (n === null) return;
    e.preventDefault();
    const v = values[n];
    if (v === undefined) return;
    groupRef.current?.querySelector<HTMLElement>(`[data-value="${CSS.escape(v)}"]`)?.focus();
    select(v, "arrow");
  };

  const tile = (item: ChoiceItem) => {
    const on = isCheck ? checkValue.includes(item.value) : radioValue === item.value;
    const onClick = (e: MouseEvent<HTMLButtonElement>) => select(item.value, e.detail === 0 ? "key" : "pointer");
    return (
      <button
        key={item.value}
        type="button"
        role={isCheck ? "checkbox" : "radio"}
        aria-checked={on}
        tabIndex={isCheck ? 0 : item.value === tabStop ? 0 : -1}
        data-value={item.value}
        className={cx(styles.choice, on && styles.on)}
        onClick={onClick}
      >
        <span className={styles.body}>
          <span className={styles.name}>{item.label}</span>
          {item.meta?.length ? <span className={styles.meta}>{item.meta.join(" · ")}</span> : null}
        </span>
        {item.figure ? <span className={styles.figure}>{item.figure}</span> : null}
        <span className={styles.mark} aria-hidden="true">
          {on ? <Lamp status="done" size="sm" ariaLabel="選んでいます" /> : null}
        </span>
      </button>
    );
  };

  const gridStyle = columns ? ({ "--cols-wide": columns.wide, "--cols-compact": columns.compact } as CSSProperties) : undefined;
  const list = (items: ChoiceItem[]) => (
    <div className={cx(styles.list, styles[layout === "list" ? "single" : layout])} style={gridStyle}>
      {items.map(tile)}
    </div>
  );

  return (
    <div className={cx(styles.group, error && styles.invalid, className)} data-fos="Choice">
      <span id={labelId} className={cx(styles.groupLabel, labelHidden && styles.hidden)}>
        {label}
      </span>
      <div
        ref={groupRef}
        role={isCheck ? "group" : "radiogroup"}
        aria-labelledby={labelId}
        aria-invalid={!isCheck && error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onKeyDown={onKeyDown}
        className={styles.items}
      >
        {props.sections
          ? props.sections.map((s) => (
              <div key={s.label} className={styles.section} role="presentation">
                <span className={styles.sectionLabel}>{s.label}</span>
                {list(s.items)}
              </div>
            ))
          : list(all)}
      </div>
      {error ? (
        <div className={styles.message} id={errorId}>
          <Lamp status="stop" size="sm" ariaLabel="誤り" />
          <span>{error}</span>
        </div>
      ) : null}
      {name
        ? (isCheck ? checkValue : radioValue != null ? [radioValue] : []).map((v) => <input key={v} type="hidden" name={name} value={v} />)
        : null}
    </div>
  );
}
