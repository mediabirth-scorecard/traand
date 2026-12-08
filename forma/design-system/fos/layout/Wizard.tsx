// Wizard（段で進む、業務。完了の段だけ顔。設計 2.9）。1つの物を順に決めて作る（予約する：メニュー → 日時 → 確かめる → 完了）。2〜5段。
// 区画：progress（段の並び）→ step（題・notice・body）＋ carry（ここまでに選んだ物）→ footer（戻る・主）／ done（完了の段、顔）
// - 選ぶ段は advance="onSelect"（選ぶと次へ。主ボタンを置かない）。確かめる段は advance="button" で主は1つ（「予約する」）
// - 予約するの返事待ちは主を busy（「予約しています」）にし、選んだ物の「変える」と戻るも止める
// - 完了の段は型が顔の調子で描く（土の地のヒーロー・HeroHeadline lg・Lamp done）。感嘆符・絵・紙吹雪は置かない
// AppShell は variant="focus" で使う
import { Action } from "./Action";
import { Facts } from "./Facts";
import { cx, HeroHeadline, Lamp, Notice, toneClassName } from "./parts";
import { Slot } from "./StateSlot";
import { StepTitle } from "./StepTitle";
import p from "./page.module.css";
import s from "./Wizard.module.css";
import t from "./type.module.css";
import { layoutRule } from "./guard";
import type { WizardDone, WizardProps } from "./types";

const two = (n: number) => String(n).padStart(2, "0");

// exit（「やめる」）は AppShell variant="focus" の上の帯が描く（同じ画面に2つ置かない）
export function Wizard({ title, steps, current, carry, step, done }: WizardProps) {
  layoutRule(steps.length >= 2 && steps.length <= 5, `Wizard の段は 2〜5 です（${steps.length}）。`);
  const at = Math.max(0, steps.findIndex((x) => x.id === current));
  layoutRule(steps.some((x) => x.id === current), `Wizard の current「${current}」が steps にありません。`);
  if (!done) {
    layoutRule(step.advance !== "button" || step.next !== undefined, `Wizard の段「${step.title}」は advance="button" なので next が要ります。`);
    layoutRule(step.advance !== "onSelect" || step.next === undefined, `Wizard の段「${step.title}」は advance="onSelect"（選ぶと次へ）なので、次へのボタン（next）を置きません。`);
  }

  if (done) return <Done done={done} />;

  const busy = Boolean(step.next?.busy);
  const facts = carry ?? [];
  return (
    <div className={cx(p.page, s.root, "fos-kind-work")} data-fos-type="Wizard" data-fos-kind="work" data-fos-mode="work" data-fos-state={step.state.kind} data-fos-step={step.id}>
      <div className={s.progress} data-fos-region="progress">
        <ol className={s.steps} aria-label={`${title}の段`}>
          {steps.map((x, i) => (
            <li key={x.id} className={cx(s.stepItem, i < at && s.past, i === at && s.now)} aria-current={i === at ? "step" : undefined}>
              <span className={t.indexLabel}>({two(i + 1)})</span>
              <span className={t.label}>{x.label}</span>
            </li>
          ))}
        </ol>
        <p className={s.compactProgress}>
          <span className={t.indexLabel}>
            ({two(at + 1)}/{two(steps.length)})
          </span>
          <span className={t.label}>{steps[at]?.label}</span>
        </p>
        <span className={s.bar} aria-hidden="true">
          {steps.map((x, i) => (
            <span key={x.id} className={cx(s.seg, i <= at && s.segOn)} />
          ))}
        </span>
      </div>
      <div className={cx(s.columns, facts.length > 0 && s.withCarry)}>
        <div className={s.stepCol} data-fos-region="step">
          <StepTitle stepId={step.id} title={step.title} className={cx(t.title, s.title)} />
          {facts.length > 0 ? (
            <details className={s.carryCompact}>
              <summary className={cx(t.bodySm, s.carryLine)}>
                <span className={t.clip}>{facts.map((f) => (typeof f.value === "string" ? f.value : f.label)).join(" · ")}</span>
                <span className={s.carryOpen}>選んだ物</span>
              </summary>
              <Facts facts={facts} blocked={busy} stacked />
            </details>
          ) : null}
          {step.notice ? (
            <div data-fos-region="notice">
              <Notice status={step.notice.status ?? "caution"}>{step.notice.message}</Notice>
            </div>
          ) : null}
          <div className={s.body} data-fos-region="body">
            <Slot state={step.state} skeleton={step.skeleton}>
              {(d: unknown) => step.body(d)}
            </Slot>
          </div>
          {step.back || (step.advance === "button" && step.next) ? (
            <div className={s.footer} data-fos-region="footer" data-fos-actionbar={step.advance === "button" ? "" : undefined}>
              {step.back ? (
                <Action spec={{ label: `← ${step.back.label}`, onClick: step.back.onClick }} look="text" blocked={busy} />
              ) : (
                <span />
              )}
              {step.advance === "button" && step.next ? <Action spec={step.next} look="primary" /> : null}
            </div>
          ) : null}
        </div>
        {facts.length > 0 ? (
          <aside className={s.carry} aria-label="選んだ物" data-fos-region="carry">
            <h2 className={cx(t.heading, s.carryTitle)}>選んだ物</h2>
            <Facts facts={facts} blocked={busy} stacked />
          </aside>
        ) : null}
      </div>
    </div>
  );
}

/** 完了の段（顔）。土の地のヒーローに、確定の Lamp・二段の見出し・名前と値・主1つと弱い1つ */
function Done({ done }: { done: WizardDone }) {
  const tone = done.tone ?? "sand";
  return (
    <div className={cx(p.page, p.face, s.root, "fos-kind-face")} data-fos-type="Wizard" data-fos-kind="face" data-fos-mode="face" data-fos-state="ready" data-fos-step="done">
      <section className={cx(s.done, toneClassName(tone))} data-fos-region="done" data-fos-tone={tone}>
        <Lamp status="done" label={done.status.label} size="md" className={s.doneLamp} />
        <HeroHeadline as="h1" size="lg" lead={done.lead} sub={done.sub} />
        <Facts facts={done.facts} className={s.doneFacts} />
        <div className={s.doneActions}>
          {done.secondary ? <Action spec={done.secondary} look="quiet" /> : null}
          <Action spec={done.primary} look="primary" />
        </div>
      </section>
    </div>
  );
}
