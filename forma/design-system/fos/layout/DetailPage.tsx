// DetailPage（詳細、業務。設計 2.7）。1つの物を見て、操作する画面（予約の詳細・予約した人・ヘルプ・書類）。
// 区画：header（戻る・題・状態・meta）→ summary（1〜3）→ result（操作の後の Notice）→ main（736）＋ side（360）→ actions
// - 状態は必ず Lamp＋名前（本文の文で書かない）。予約内容を Card 1枚に詰めない（名前と値の並び）
// - 元に戻せない操作は confirm：押すと同じ場所が ActionNote＋［やめる］［取り消す］に替わる（ダイアログを重ねない・赤くしない）
// - 読み込み中は題と戻るを出したまま、status・summary・main を骨組み、actions は出さない。見つからない（empty）は画面全体の空
import type * as React from "react";
import { Action } from "./Action";
import { FactGroupView, isFactGroup } from "./Facts";
import { cx, Lamp, Notice } from "./parts";
import { PageHeader } from "./PageHeader";
import { Slot, StateSlot } from "./StateSlot";
import { Summary } from "./Summary";
import p from "./page.module.css";
import s from "./DetailPage.module.css";
import t from "./type.module.css";
import { layoutRule } from "./guard";
import type { DetailPageProps } from "./types";

export function DetailPage<T>({ title, back, state, status, meta, summary, main, side, actions, result, read = false, skeleton }: DetailPageProps<T>) {
  // 見つからない（404）：題も出せないので画面全体の空。ほかの人の物かどうかは言わない
  if (state.kind === "empty") {
    return <StateSlot state={state} skeleton={{ facts: skeleton?.facts ?? 6 }} page>{() => null}</StateSlot>;
  }
  const data = state.kind === "ready" || state.kind === "partial" ? state.data : undefined;
  const sum = data !== undefined && summary ? summary(data) : [];
  if (data !== undefined && summary && !read) layoutRule(sum.length >= 1 && sum.length <= 3, `DetailPage の要約は 1〜3 です（${sum.length}）。`);
  const act = data !== undefined && actions ? actions(data) : null;
  const sideGroups = data !== undefined && side && !read ? side(data) : [];
  const busy = Boolean(act?.primary?.busy || act?.secondary?.busy);
  const showSummarySkeleton = state.kind === "loading" && summary && !read;

  return (
    <div
      className={cx(p.page, read && p.read, "fos-kind-work")}
      data-fos-type="DetailPage"
      data-fos-kind="work"
      data-fos-mode="work"
      data-fos-state={state.kind}
    >
      <PageHeader
        title={title}
        back={back}
        pending={state.kind === "loading" && Boolean(status || meta)}
        status={data !== undefined && status ? status(data) : undefined}
        meta={data !== undefined && meta ? meta(data) : undefined}
      />
      {showSummarySkeleton ? <Summary state={{ kind: "loading" }} max={3} skeletonTiles={skeleton?.summary ?? 3} /> : null}
      {sum.length > 0 ? <Summary items={sum} max={3} /> : null}
      {result ? (
        <div data-fos-region="result" aria-live="polite">
          <Notice status={result.status ?? "done"}>{result.children}</Notice>
        </div>
      ) : null}
      <div className={cx(s.columns, sideGroups.length > 0 && s.withSide)}>
        <div className={s.main} data-fos-region="main">
          <Slot state={state} skeleton={{ facts: skeleton?.facts ?? 6 }}>
            {(d: T) => (
              <div className={s.stack}>
                {main(d).map((block, i) =>
                  isFactGroup(block) ? <FactGroupView key={block.title ?? i} group={block} blocked={busy} /> : <div key={(block as React.ReactElement).key ?? i}>{block}</div>,
                )}
              </div>
            )}
          </Slot>
        </div>
        {sideGroups.length > 0 ? (
          <aside className={s.side} data-fos-region="side" aria-label="付けたり">
            {sideGroups.map((g, i) => (
              <FactGroupView key={g.title ?? i} group={g} />
            ))}
          </aside>
        ) : null}
      </div>
      {act && (act.primary || act.secondary) ? (
        <div className={s.actions} data-fos-region="actions" data-fos-actionbar="">
          {/* 操作の失敗はボタンのすぐ上（390 の下の帯の中でも見える所）。入れた値・選んだ物は消さない */}
          <div className={s.actionError} role="alert">
            {act.error ? (
              <>
                <Lamp status="stop" size="sm" ariaLabel="止まっています" />
                <span className={cx(t.bodySm, s.actionErrorText)}>{act.error.message}</span>
                {act.error.action ? <Action spec={act.error.action} look="text" /> : null}
              </>
            ) : null}
          </div>
          {act.note && !act.error ? <span className={cx(t.bodySm, s.note)}>{act.note}</span> : null}
          <span className={s.buttons}>
            {act.secondary ? <Action spec={act.secondary} look="quiet" blocked={busy && !act.secondary.busy} /> : null}
            {act.primary ? <Action spec={act.primary} look="primary" blocked={busy && !act.primary.busy} /> : null}
          </span>
        </div>
      ) : null}
    </div>
  );
}
