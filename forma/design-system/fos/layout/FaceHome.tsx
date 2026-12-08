// FaceHome（顔のホーム、顔。設計 2.10）。ログインの直後のホーム、ログインの入口（variant="gate"）、お客様の最初の画面。1つのプロダクトに2〜3画面まで。
// 区画：hero（土の地1色・HeroHeadline lg・主役の数字1つ・DotField 1つ・主の操作1つ）→ board（タイル 0〜6）→ stop（止まりがあるときだけ）→ stream（5行まで）
// - 主役の数字は num-hero（240）を1画面に1つ。390 では num-xl（88）に型が下げる。極大の数字を2つ置かない
// - 主の操作は ActionDisc（2〜5字の動詞）か Button primary（6字以上）のどちらか1つ。390 では下の actionbar に移る
// - 差し色は2枚まで、土の地はヒーローと合わせて2色まで。状態の面は StopPanel 1つまで。Table・Field・Tabs は置けない（props に場所が無い）
import Link from "next/link";
import type * as React from "react";
import { Action } from "./Action";
import { AiWorking, CardStack, cx, DotField, Gauge, HeroHeadline, Lamp, MetricTile, StopPanel, toneClassName } from "./parts";
import { Section } from "./Section";
import { Slot } from "./StateSlot";
import { Tile, TileGrid } from "./Tile";
import p from "./page.module.css";
import s from "./FaceHome.module.css";
import t from "./type.module.css";
import { layoutRule } from "./guard";
import type { EarthTone, FaceHomeProps, FaceTile, SlotState, StreamItem } from "./types";

const EARTH: readonly string[] = ["sand", "khaki", "sage", "olive", "clay"];
const SIGNAL: readonly string[] = ["yellow", "orange", "green", "oxblood"];

/** 盤の決まり（設計 2.10）：6枚まで・差し色は2枚まで・土の地はヒーローと合わせて2色まで・極大の数字は1つ */
export function checkBoard(tiles: FaceTile[], heroTone: EarthTone, heroHasMetric: boolean): void {
  layoutRule(tiles.length <= 6, `FaceHome の盤のタイルは 6 枚までです（${tiles.length}）。`);
  const tones = tiles.flatMap((x) => (x.kind === "metric" && x.tone ? [x.tone] : x.kind === "stack" ? x.items.flatMap((i) => (i.tone ? [i.tone] : [])) : []));
  const signals = tones.filter((x) => SIGNAL.includes(x)).length;
  layoutRule(signals <= 2, `FaceHome の差し色は 2 枚までです（${signals}）。`);
  const earths = new Set([heroTone, ...tones.filter((x) => EARTH.includes(x))]);
  layoutRule(earths.size <= 2, `FaceHome の土の地はヒーローと合わせて 2 色までです（${[...earths].join("・")}）。`);
  const giants = tiles.filter((x) => x.kind === "metric" && x.size === "giant").length;
  layoutRule(giants <= 1 && !(heroHasMetric && giants > 0), "FaceHome の極大の数字は1画面に1つです（ヒーローの数字と MetricTile size=\"giant\" を両方置かない）。");
}

function BoardTile({ tile }: { tile: FaceTile }) {
  switch (tile.kind) {
    case "metric":
      return (
        <div className={s.cell} style={{ "--fos-span": tile.span ?? 1 } as React.CSSProperties} data-fos-tile="">
          <MetricTile {...tile} />
        </div>
      );
    case "gauge":
      return (
        <Tile span={tile.span ?? 1} index={tile.index} title={tile.title} full>
          {tile.sub ? <span className={cx(t.bodySm, s.muted)}>{tile.sub}</span> : null}
          <span className={s.gauge}>
            <Gauge screen="face" value={tile.value} max={tile.max} unit={tile.unit} label={tile.title} warnAt={tile.warnAt} />
          </span>
        </Tile>
      );
    case "stack":
      return (
        <div className={s.cell} style={{ "--fos-span": tile.span ?? 2 } as React.CSSProperties} data-fos-tile="">
          <CardStack {...tile} />
        </div>
      );
    case "ai":
      return (
        <div className={s.cell} style={{ "--fos-span": tile.span ?? 2 } as React.CSSProperties} data-fos-tile="">
          <AiWorking {...tile} size="card" />
        </div>
      );
  }
}

function HeroMetric({ state }: { state: NonNullable<FaceHomeProps["hero"]["metric"]> }) {
  return (
    <Slot
      state={state}
      skeleton={{ block: "hero" }}
      quiet
      className={s.metric}
      empty={state.kind === "empty" ? <Figure value={0} unit={state.unit} label={state.label} /> : undefined}
    >
      {(d) => <Figure value={d.value} unit={d.unit} label={d.label} />}
    </Slot>
  );
}

function Figure({ value, unit, label }: { value: number; unit?: string; label: string }) {
  return (
    // 主役の数字の印（data-fos="BigNumber"・data-fos-size="hero"。num-hero 240）。業務の画面に置かない検査（audit.ts）が数える。
    // 止まりがあるときの StopPanel の中の giant とは別に数える（設計 2.10 は hero と stop を同じ画面に置く）
    <span className={s.figure} role="group" aria-label={`${label} ${value.toLocaleString("ja-JP")}${unit ?? ""}`} data-fos="BigNumber" data-fos-size="hero">
      <span className={cx(t.label, s.figureLabel)} aria-hidden="true">
        {label}
      </span>
      <span className={s.figureRow} aria-hidden="true">
        <span className={t.numHero}>{value.toLocaleString("ja-JP")}</span>
        {unit ? <span className={cx(t.heading, s.figureUnit)}>{unit}</span> : null}
      </span>
    </span>
  );
}

function Stream({ stream }: { stream: NonNullable<FaceHomeProps["stream"]> }) {
  return (
    <div className={p.faceBreak} data-fos-region="stream">
      <Section title={stream.title} action={stream.more ? { label: stream.more.label, href: stream.more.href } : undefined} state={stream.state as SlotState<StreamItem[]>} skeleton={{ rows: 5 }}>
        {(items: StreamItem[]) => (
          <ul className={s.stream}>
            {items.slice(0, 5).map((it) => {
              const body = (
                <>
                  <Lamp status={it.status} size="sm" />
                  <span className={cx(t.bodySm, t.clip, s.streamText)}>{it.text}</span>
                  <span className={cx(t.numSm, s.streamAt)}>{it.at}</span>
                </>
              );
              return (
                <li key={it.id}>
                  {it.href ? (
                    <Link href={it.href} className={cx(s.streamRow, s.streamPress)}>
                      {body}
                    </Link>
                  ) : (
                    <span className={s.streamRow}>{body}</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </div>
  );
}

export function FaceHome({ variant = "home", hero, board, stop, stream }: FaceHomeProps) {
  const gate = variant === "gate";
  if (gate) layoutRule(!hero.metric && !board && !stream && !stop, "FaceHome の gate（ログインの入口）はヒーローだけです（数字・盤・stream を渡さない）。");
  layoutRule(!hero.note || gate, "FaceHome の note（どうすればよいかの1行）は gate だけです。");
  layoutRule(!hero.alert || gate, "FaceHome の alert（入れなかった理由の1行）は gate だけです。");
  const boardTiles = board && (board.kind === "ready" || board.kind === "partial") ? board.data : [];
  checkBoard(boardTiles, hero.tone, Boolean(hero.metric));
  const disc = hero.action.form === "disc";
  const chars = [...hero.action.label].length;
  if (disc) layoutRule(chars >= 2 && chars <= 5, `ActionDisc の言葉は 2〜5 字の動詞です（「${hero.action.label}」は Button primary にしてください）。`);
  else layoutRule(chars >= 6, `主の操作の言葉が 5 字までなら ActionDisc にします（「${hero.action.label}」。form: "disc"）。`);
  // 画面の状態：ヒーローの数字が揃っていなければその状態、次に盤、揃っていて止まりがあれば一部
  const heroKind = hero.metric?.kind ?? "ready";
  const boardKind = board?.kind ?? "ready";
  const state = heroKind !== "ready" ? heroKind : boardKind !== "ready" ? boardKind : stop && stop.items.length > 0 ? "partial" : "ready";

  return (
    <div className={cx(p.page, p.face, "fos-kind-face")} data-fos-type="FaceHome" data-fos-kind="face" data-fos-mode="face" data-fos-state={state} data-fos-variant={variant}>
      <div className={cx(s.hero, gate && s.gate, toneClassName(hero.tone))} data-fos-region="hero" data-fos-tone={hero.tone}>
        <div className={s.heroTop}>
          {/* 第19版：日本語の見出しに英字の小見出しを重ね書きしない（hero.en は描かない。英字だけの見出しは HeroHeadline lang="en"） */}
          <span />
          {hero.pattern ? <DotField shape={hero.pattern} className={s.pattern} /> : null}
        </div>
        <HeroHeadline as="h1" size="lg" lead={hero.lead} sub={hero.sub} />
        {gate && hero.alert ? (
          <div className={s.alert} data-fos-region="alert">
            {hero.alert}
          </div>
        ) : null}
        <div className={s.heroFoot}>
          {hero.metric ? <HeroMetric state={hero.metric} /> : <span />}
          <div className={cx(s.heroAction, disc ? s.discSlot : s.buttonSlot)} data-fos-actionbar="">
            <Action spec={hero.action} look={disc ? "disc" : "primary"} />
          </div>
        </div>
        {hero.note ? <p className={cx(t.bodySm, s.note)}>{hero.note}</p> : null}
      </div>
      {board ? (
        <div data-fos-region="board">
          <TileGrid state={board} skeletonTiles={3} columns={{ wide: 4, compact: 1 }}>
            {(tiles: FaceTile[]) => tiles.slice(0, 6).map((x, i) => <BoardTile key={`${x.kind}-${i}`} tile={x} />)}
          </TileGrid>
        </div>
      ) : null}
      {stop && stop.items.length > 0 ? (
        <div className={p.faceBreak} data-fos-region="stop">
          <StopPanel {...stop} screen="face" />
        </div>
      ) : null}
      {stream ? <Stream stream={stream} /> : null}
    </div>
  );
}
