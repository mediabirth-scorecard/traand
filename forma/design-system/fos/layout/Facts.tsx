// 「名前：値」の並び（Fact・FactGroup。DetailPage の本文と横の段、Wizard の選んだ物と完了の段）。
// 名前は label・ink-muted、値は body・ink。数字・日時・金額は mono（等幅、右寄せはしない）。wide は名前と値を横に、compact は名前の下に値。
import { Action } from "./Action";
import { cx, Lamp } from "./parts";
import s from "./blocks.module.css";
import t from "./type.module.css";
import type { Fact, FactGroup } from "./types";

export function Facts({ facts, blocked = false, stacked = false, className }: { facts: Fact[]; blocked?: boolean; stacked?: boolean; className?: string }) {
  return (
    <dl className={cx(s.facts, stacked && s.factsStacked, className)}>
      {facts.map((f) => (
        <div key={f.label} className={s.factRow}>
          <dt className={cx(t.label, s.factLabel)}>{f.label}</dt>
          <dd className={cx(f.mono ? s.factMono : t.body, s.factValue)}>
            {f.status ? <Lamp status={f.status} size="sm" /> : null}
            <span className={s.factText}>{f.value}</span>
            {f.edit ? <Action spec={f.edit} look="text" blocked={blocked} className={s.factEdit} /> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function FactGroupView({ group, blocked }: { group: FactGroup; blocked?: boolean }) {
  return (
    <section className={s.factGroup}>
      {group.title ? <h2 className={cx(t.heading, s.factGroupTitle)}>{group.title}</h2> : null}
      <Facts facts={group.facts} blocked={blocked} />
    </section>
  );
}

/** FactGroup か（DetailPage の main に Section の要素と混ぜて渡せるため） */
export function isFactGroup(x: unknown): x is FactGroup {
  return typeof x === "object" && x !== null && Array.isArray((x as FactGroup).facts) && !("$$typeof" in x);
}
