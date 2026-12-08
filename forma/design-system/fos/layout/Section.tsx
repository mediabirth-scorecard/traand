// Section（区画、設計 2.3）。骨組みの型の本文を、見出しのある塊に分ける。業務・顔の両方。
// 業務は既定で箱にしない（line の区切り）。boxed で surface・radius-sm・内側 space-4。顔では英字の小見出し en を出せる（業務では出さない）。
import { Action } from "./Action";
import { cx } from "./parts";
import { Slot } from "./StateSlot";
import s from "./blocks.module.css";
import t from "./type.module.css";
import { layoutRule } from "./guard";
import type { SectionProps } from "./types";

export function Section<T = unknown>({ title, en, count, action, span = "full", boxed = false, state, skeleton, children }: SectionProps<T>) {
  if (state) layoutRule(skeleton !== undefined, `Section「${title ?? ""}」に state を渡すときは skeleton も渡してください。`);
  const body = state ? (
    <Slot state={state} skeleton={skeleton ?? { rows: 3 }}>
      {(d: T) => (typeof children === "function" ? children(d) : children)}
    </Slot>
  ) : typeof children === "function" ? null : (
    children
  );
  layoutRule(state !== undefined || typeof children !== "function", `Section「${title ?? ""}」の children を関数にするときは state を渡してください。`);
  return (
    <section className={cx(s.section, boxed && s.boxed)} data-fos-section={span}>
      {title ? (
        <div className={s.sectionHead}>
          <h2 className={cx(t.heading, s.sectionTitle)}>
            {en ? <span className={cx(t.displaySm, s.sectionEn)}>{en}</span> : null}
            <span>{title}</span>
          </h2>
          {count !== undefined ? <span className={cx(t.numSm, s.muted)}>{count.toLocaleString("ja-JP")}</span> : null}
          {action ? <Action spec={action} look="text" className={s.sectionAction} /> : null}
        </div>
      ) : null}
      <div className={s.sectionBody}>{body}</div>
    </section>
  );
}
