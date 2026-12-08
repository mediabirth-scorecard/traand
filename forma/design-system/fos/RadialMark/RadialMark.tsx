import type { CSSProperties } from "react";
import { cx } from "../_internal/util";
import styles from "./RadialMark.module.css";

export { FOS_RADIAL_MARK_VERSION } from "./version";

export type RadialState = "idle" | "work" | "wait" | "done" | "stop";

export const RADIAL_STATE_NAME: Record<RadialState, string> = {
  idle: "待機",
  work: "作業中",
  wait: "答え待ち",
  done: "済み",
  stop: "止まっています",
};

export type RadialMarkProps = {
  /** 段の数（線の数＝段の数。FORMA の作り手は 読む・倉庫を探す・書く・検査・取り込み の5段） */
  total?: number;
  /** 済んだ段の数 */
  done?: number;
  state?: RadialState;
  /** 大きさ（px）。20＝表の行・AiWorking inline、40＝既定、56＝AiWorking card、96＝顔のタイル */
  size?: number;
  /** 暗い面・lamp-well の円の上で描く */
  well?: boolean;
  /** 読み上げの頭（既定「AI」） */
  label?: string;
  ariaLabel?: string;
  /** 横に同じ言葉があるとき（読み上げない） */
  decorative?: boolean;
  className?: string;
};

export type Ray = { key: number; stage: number; x1: number; y1: number; x2: number; y2: number; cell: "done" | "now" | "wait" | "stop" | "todo" };

const RAY_CLASS: Record<Ray["cell"], string> = { done: "rayDone", now: "rayNow", wait: "rayWait", stop: "rayStop", todo: "rayTodo" };

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/**
 * 線の並び。1段を k 本の線で描く（線が 16 本以上になるように）。いまの段だけが now・wait・stop になる。
 * 段の数と線の段の数は必ず同じ（段の数と違う本数で描かない）。
 */
export function radialRays(total: number, done: number, state: RadialState): Ray[] {
  const t = Math.max(1, Math.floor(total));
  const d = state === "done" ? t : Math.max(0, Math.min(t, Math.floor(done)));
  const k = Math.max(1, Math.ceil(16 / t));
  const count = t * k;
  return Array.from({ length: count }, (_, i) => {
    const stage = Math.floor(i / k);
    const a = ((-90 + (360 * (i + (k > 1 ? 0.5 : 0))) / count) * Math.PI) / 180;
    const cell: Ray["cell"] =
      stage < d ? "done" : stage === d && state === "work" ? "now" : stage === d && state === "wait" ? "wait" : stage === d && state === "stop" ? "stop" : "todo";
    return { key: i, stage, x1: r3(50 + 31 * Math.cos(a)), y1: r3(50 + 31 * Math.sin(a)), x2: r3(50 + 47 * Math.cos(a)), y2: r3(50 + 47 * Math.sin(a)), cell };
  });
}

/** 放射の印（DS v18 RadialMark）。回さない。動くのは「いまの段」の1本の明るさだけ。進みは数字の 3/5 も必ず添える（読み上げに入れる） */
export function RadialMark({ total = 12, done = 0, state = "idle", size = 40, well = false, label = "AI", ariaLabel, decorative = false, className }: RadialMarkProps) {
  const t = Math.max(1, Math.floor(total));
  const d = state === "done" ? t : Math.max(0, Math.min(t, Math.floor(done)));
  const rays = radialRays(t, d, state);
  const sw = Math.max(3, Math.min(8, 96 / rays.length));
  const a11y = decorative ? { "aria-hidden": true as const } : { role: "img", "aria-label": ariaLabel ?? `${label} ${RADIAL_STATE_NAME[state]} ${d}/${t}` };
  return (
    <span className={cx(styles.radial, styles[state], well && styles.well, className)} style={{ width: size, height: size }} data-fos="RadialMark" {...a11y}>
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        {well ? <circle cx={50} cy={50} r={50} className={styles.wellDisc} /> : null}
        <g strokeWidth={r3(sw)} strokeLinecap="round">
          {rays.map((ray) => (
            <line
              key={ray.key}
              x1={ray.x1}
              y1={ray.y1}
              x2={ray.x2}
              y2={ray.y2}
              className={styles[RAY_CLASS[ray.cell]]}
              style={{ "--i": ray.stage } as CSSProperties}
            />
          ))}
        </g>
        <circle cx={50} cy={50} r={14} className={styles.core} />
      </svg>
    </span>
  );
}
