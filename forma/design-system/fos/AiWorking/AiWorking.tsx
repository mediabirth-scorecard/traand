"use client";

import type { CSSProperties, ReactNode } from "react";
import { Button } from "../Button/Button";
import { Lamp } from "../Lamp/Lamp";
import { RadialMark } from "../RadialMark/RadialMark";
import { useMarkNew } from "../_internal/useMarkNew";
import { cx, mmss } from "../_internal/util";
import styles from "./AiWorking.module.css";

export { FOS_AI_WORKING_VERSION } from "./version";

/** 作業中・答え待ち（人の番）・済み・止まり */
export type AiWorkState = "work" | "wait" | "done" | "stop";
/** inline＝枠なしの1行／row＝札（既定）／card＝顔の画面の札。window（AI の窓）は AiPresence を使うのでプロダクトには入れない */
export type AiWorkSize = "inline" | "row" | "card";

export type AiOutput = { id: string; title: string; meta?: string };

export const AI_WORK_STATE_NAME: Record<AiWorkState, string> = { work: "作業中", wait: "答え待ち", done: "済み", stop: "止まっている" };
const LAMP_OF: Record<AiWorkState, "ai" | "caution" | "done" | "stop"> = { work: "ai", wait: "caution", done: "done", stop: "stop" };

export type AiWorkingProps = {
  /** 誰が。既定「AI」（用語集：AI は全部「AI」と呼ぶ。第19版） */
  who?: string;
  /** 何を（太字）。「考えています」「お待ちください」とは書かない */
  task: string;
  /** 記号（font-mono） */
  code?: string;
  /** 経った秒。使う側が1秒ごとに渡す（mm:ss の等幅で出す） */
  elapsed?: number;
  /** 人が止められるときだけ「止める」（弱いボタン）。決めるのは人 */
  onStop?: () => void;
  stopLabel?: string;
  state?: AiWorkState;
  size?: AiWorkSize;
  /** 段の名前の並び（FORMA は 読む・倉庫を探す・書く・検査・取り込み） */
  stages?: string[];
  /** いまの段（0 から） */
  at?: number;
  /** done のときの結果の名詞句（「下書き 3 件」） */
  result?: string;
  /** wait・stop のときの理由の名詞句（「倉庫に同じ部品が2つ」） */
  reason?: string;
  /** 答える・やり直す・開くの1つ（card の wait・stop では主ボタン） */
  action?: { label: string; onClick?: () => void };
  /** card のできた物（新しい物は下に足す。上に差し込まない） */
  outputs?: AiOutput[];
  outputsLabel?: string;
  /**
   * いつ終わるかの目安（row だけが出す。1.2.0。省略できる）。
   * at＝終わる見込みの時刻（UTC の Date か ISO の文字。日本時間の HH:mm で出す）／minutes＝あと約 n 分。両方あれば at
   */
  eta?: { at?: Date | string; minutes?: number };
  /** 順番待ちの位置（1 から。「順番 2 番目」）。AI でない待ち（自動の検査・自動準備）も who を変えて同じ row で出す（1.2.0。省略できる） */
  queue?: number;
  className?: string;
};

type Steps = { stages: string[]; total: number; at: number; done: number; name: string; text: string };

/** 段の進み。done のときは全部済み */
export function aiSteps(stages: string[] | undefined, at: number | undefined, state: AiWorkState): Steps | null {
  if (!stages?.length) return null;
  const total = stages.length;
  const i = Math.max(0, Math.min(total - 1, at ?? 0));
  return { stages, total, at: i, done: state === "done" ? total : i, name: stages[i] ?? "", text: state === "done" ? `${total}/${total}` : `${i + 1}/${total}` };
}

const JST_HM = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** 目安の言葉：「目安 14:20」（日本時間）・「約 12 分」・「約 3 時間」。読めない値・負の値は出さない */
export function aiEtaText(eta: AiWorkingProps["eta"]): string | null {
  if (!eta) return null;
  if (eta.at != null) {
    const d = eta.at instanceof Date ? eta.at : new Date(eta.at);
    if (!Number.isNaN(d.getTime())) return `目安 ${JST_HM.format(d)}`;
  }
  const m = eta.minutes;
  if (m == null || !Number.isFinite(m) || m < 0) return null;
  if (m < 1) return "約 1 分";
  if (m < 120) return `約 ${Math.round(m)} 分`;
  return `約 ${Math.round(m / 60)} 時間`;
}

/** 順番の言葉：「順番 2 番目」。1 より小さい・整数でない値は出さない */
export function aiQueueText(queue: number | undefined): string | null {
  return queue != null && Number.isInteger(queue) && queue >= 1 ? `順番 ${queue} 番目` : null;
}

/** 主の言葉：done は結果、wait・stop は理由、work は何を */
export function aiMainText(p: Pick<AiWorkingProps, "task" | "result" | "reason">, state: AiWorkState): string {
  if (state === "done") return p.result ?? p.task;
  if (state === "wait" || state === "stop") return p.reason ?? p.task;
  return p.task;
}

/**
 * 読み上げ（live region の中の文字）：「AI 作業中 体験設計の画面の下書き 書く 3/5」。
 * 経った時間は入れない（毎秒変わるたびに読ませない）。状態・段・結果が変わったときだけ文字が変わり、読み上げソフトが読む。
 */
export function aiSpoken(p: AiWorkingProps, state: AiWorkState): string {
  const st = aiSteps(p.stages, p.at, state);
  const pending = state !== "done";
  // 目安と順番は row だけが見せるので、読み上げも row だけ（見えない物を読ませない）
  const timed = pending && (p.size ?? "row") === "row";
  return [
    p.who ?? "AI",
    AI_WORK_STATE_NAME[state],
    aiMainText(p, state),
    st && pending ? `${st.name} ${st.text}` : null,
    timed ? aiQueueText(p.queue) : null,
    timed ? aiEtaText(p.eta) : null,
  ]
    .filter(Boolean)
    .join(" ");
}

/** live region の中に置く、見えない読み上げの1文（aria-label の変化はほとんどの読み上げソフトが読まないので、中の文字にする） */
function Live({ text }: { text: string }) {
  return <span className={styles.live}>{text}</span>;
}

function ActionButton({ p, state, size }: { p: AiWorkingProps; state: AiWorkState; size: AiWorkSize }) {
  if (state === "work" && p.onStop) {
    return (
      <Button variant="quiet" size="sm" onClick={p.onStop}>
        {p.stopLabel ?? "止める"}
      </Button>
    );
  }
  if (p.action) {
    // card の答え待ち・止まりでは、人の番の1つを主にする。済みの「開く」は弱い
    const primary = size === "card" && state !== "done";
    return primary ? (
      <Button variant="primary" size="sm" onClick={p.action.onClick}>
        {p.action.label}
      </Button>
    ) : (
      <Button variant="quiet" size="sm" onClick={p.action.onClick}>
        {p.action.label}
      </Button>
    );
  }
  return null;
}

function StepBars({ steps, state, named = false }: { steps: Steps; state: AiWorkState; named?: boolean }) {
  return (
    <ol className={cx(styles.steps, named && styles.named)} aria-hidden="true">
      {steps.stages.map((name, i) => {
        const cell = i < steps.done ? "done" : i === steps.done ? (state === "work" ? "now" : state === "wait" ? "wait" : state === "stop" ? "stop" : "todo") : "todo";
        return (
          <li key={`${name}-${i}`} className={styles.step} data-cell={cell} style={{ "--i": i } as CSSProperties}>
            <span className={styles.bar} />
            {named ? <span className={styles.stepName}>{name}</span> : null}
          </li>
        );
      })}
    </ol>
  );
}

function Card({ p, state, steps, spoken, main, who }: { p: AiWorkingProps; state: AiWorkState; steps: Steps | null; spoken: string; main: string; who: string }) {
  const outs = p.outputs ?? [];
  const shown = outs.slice(-3);
  const listRef = useMarkNew<HTMLUListElement>(outs.map((o) => o.id), styles.isNew);
  const label = p.outputsLabel ?? "できた物";
  return (
    <div className={cx(styles.card, styles[`card-${state}`], p.className)} role="status" data-fos="AiWorking" data-fos-size="card">
      <Live text={spoken} />
      <div className={styles.cardHead} aria-hidden="true">
        <RadialMark state={state} total={steps?.total ?? 1} done={steps?.done ?? (state === "done" ? 1 : 0)} size={56} decorative />
        <div className={styles.cardWho}>
          <span className={styles.cardTag}>{who}</span>
          <span className={styles.cardState}>{AI_WORK_STATE_NAME[state]}</span>
        </div>
        {state === "work" && p.elapsed != null ? <span className={styles.time}>{mmss(p.elapsed)}</span> : p.code ? <span className={styles.code}>{p.code}</span> : null}
      </div>
      <div className={styles.cardTask} aria-hidden="true">
        {main}
      </div>
      {steps ? <StepBars steps={steps} state={state} named /> : null}
      <div className={styles.outHead} aria-hidden="true">
        <span>{label}</span>
        <span className={styles.num}>{outs.length}</span>
      </div>
      <ul ref={listRef} className={styles.outs} aria-label={`${label} ${outs.length}件`}>
        {shown.map((o) => (
          <li key={o.id} data-id={o.id} className={styles.out}>
            <span>{o.title}</span>
            {o.meta ? <span className={styles.num}>{o.meta}</span> : null}
          </li>
        ))}
        {outs.length > shown.length ? <li className={styles.more}>ほか {outs.length - shown.length} 件</li> : null}
      </ul>
      <div className={styles.cardFoot}>
        <ActionButton p={p} state={state} size="card" />
      </div>
    </div>
  );
}

/**
 * AI が動いている間の表示（DS v18 AiWorking）。黄の点のマス目が組み替わり、何をしているかと経った時間を出す。
 * row は目安（eta：時刻か約 n 分）と順番（queue：n 番目）を出せる（1.2.0）。
 * 回る輪・進み具合の分からない棒は使わない。AI に一人称で話させない。AI の札に「承認する」を置かない（決めるのは人の ApprovalBar）。
 */
export function AiWorking(props: AiWorkingProps): ReactNode {
  const state: AiWorkState = props.state && AI_WORK_STATE_NAME[props.state] ? props.state : "work";
  const size: AiWorkSize = props.size ?? "row";
  const steps = aiSteps(props.stages, props.at, state);
  const spoken = aiSpoken(props, state);
  const main = aiMainText(props, state);
  const who = props.who ?? "AI";

  if (size === "card") return <Card p={props} state={state} steps={steps} spoken={spoken} main={main} who={who} />;

  if (size === "inline") {
    return (
      <div className={cx(styles.inline, styles[`inline-${state}`], props.className)} role="status" data-fos="AiWorking" data-fos-size="inline">
        <Live text={spoken} />
        <RadialMark state={state} total={steps?.total ?? 1} done={steps?.done ?? (state === "done" ? 1 : 0)} size={20} decorative />
        <span className={styles.inlineWho} aria-hidden="true">
          {who}
        </span>
        <span className={styles.inlineState} aria-hidden="true">
          {AI_WORK_STATE_NAME[state]}
        </span>
        <span className={styles.inlineMain} aria-hidden="true">
          {main}
        </span>
        <span className={styles.inlineMeta} aria-hidden="true">
          {steps && state !== "done" ? <span>{steps.name}</span> : null}
          {steps ? <span className={styles.num}>{steps.text}</span> : null}
          {state === "work" && props.elapsed != null ? <span className={styles.num}>{mmss(props.elapsed)}</span> : null}
        </span>
        <ActionButton p={props} state={state} size={size} />
      </div>
    );
  }

  const queueText = state !== "done" ? aiQueueText(props.queue) : null;
  const etaText = state !== "done" ? aiEtaText(props.eta) : null;
  return (
    <div className={cx(styles.row, styles[`row-${state}`], props.className)} role="status" data-fos="AiWorking" data-fos-size="row">
      <Live text={spoken} />
      <span aria-hidden="true" className={styles.lampSlot}>
        <Lamp status={LAMP_OF[state]} size="lg" ariaLabel={AI_WORK_STATE_NAME[state]} />
      </span>
      <div className={styles.body} aria-hidden="true">
        <span className={styles.who}>
          {who}
          {state !== "work" ? <span className={styles.stateName}>{` · ${AI_WORK_STATE_NAME[state]}`}</span> : null}
        </span>
        <span className={styles.task}>{main}</span>
        {props.code ? <span className={styles.code}>{props.code}</span> : null}
        {steps ? (
          <span className={styles.stepLine}>
            <StepBars steps={steps} state={state} />
            {state !== "done" ? (
              <span className={styles.stepMeta}>
                {steps.name} <span className={styles.num}>{steps.text}</span>
              </span>
            ) : null}
          </span>
        ) : null}
      </div>
      {queueText || etaText ? (
        <span className={styles.eta} aria-hidden="true" data-fos-eta="">
          {queueText ? <span className={styles.num}>{queueText}</span> : null}
          {etaText ? <span className={styles.num}>{etaText}</span> : null}
        </span>
      ) : null}
      {props.elapsed != null && state !== "done" ? (
        <span className={styles.time} aria-hidden="true">
          {mmss(props.elapsed)}
        </span>
      ) : null}
      <ActionButton p={props} state={state} size={size} />
    </div>
  );
}
