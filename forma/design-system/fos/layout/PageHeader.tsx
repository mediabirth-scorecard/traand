// PageHeader（業務の題の段、設計 2.2）。ListPage・DetailPage・FormPage の一番上に型が描く（作り手は props を型に渡す）。
// - 題は title（24/34・700）の <h1>。画面に1つ。読み込み中も出したまま
// - 戻るは1段だけ、題の上。件数は題の右（num-md）。状態は Lamp sm＋名前。meta は3つまでを「·」でつなぐ
// - 操作は右端に主1つ、その左に弱い2つまで、3つ目からは「その他の操作」。390 では主は下の actionbar（親指の届く所）、弱いは全て「その他の操作」
// - 題の下に説明の段落を置かない（props に場所が無い）
import Link from "next/link";
import { Action, MoreActions } from "./Action";
import { cx, Lamp, Tabs } from "./parts";
import s from "./PageHeader.module.css";
import t from "./type.module.css";
import { layoutRule, upTo } from "./guard";
import type { PageHeaderProps } from "./types";

/** （型の中だけ）status と meta を骨組みにする（読み込み中）。primary を弱いに下げる（ListPage の panel を開いている間） */
type HeaderInner = PageHeaderProps & { pending?: boolean; demotePrimary?: boolean };

export function PageHeader({ title, back, count, status, meta, primary, secondary, tabs, pending = false, demotePrimary = false }: HeaderInner) {
  const metas = upTo(meta, 3, "PageHeader の meta");
  if (tabs) layoutRule(tabs.items.length >= 2 && tabs.items.length <= 6, `PageHeader の tabs は 2〜6 です（${tabs.items.length}）。`);
  const weak = [...(demotePrimary && primary ? [primary] : []), ...(secondary ?? [])];
  const main = demotePrimary ? undefined : primary;
  const blocked = Boolean(main?.busy || weak.some((a) => a.busy));
  const inline = weak.slice(0, 2);
  const rest = weak.slice(2);
  const hasLine = pending || status || metas.length > 0;
  return (
    <header className={s.header} data-fos-region="header">
      {back ? (
        <Link href={back.href} className={cx(t.bodySm, s.back)}>
          <span aria-hidden="true">←</span>
          <span>{back.label}</span>
        </Link>
      ) : null}
      <div className={s.row}>
        <div className={s.titleBlock}>
          <h1 className={cx(t.title, s.title)}>{title}</h1>
          {count !== undefined ? (
            <span className={cx(t.numMd, s.count)} aria-label={`${count.toLocaleString("ja-JP")} 件`}>
              {count.toLocaleString("ja-JP")}
            </span>
          ) : null}
        </div>
        {weak.length > 0 || main ? (
          <div className={s.actions}>
            {inline.map((a) => (
              <Action key={a.label} spec={a} look="quiet" blocked={blocked && !a.busy} className={s.wideOnly} />
            ))}
            <MoreActions actions={rest} blocked={blocked} className={s.wideOnly} />
            <MoreActions actions={weak} blocked={blocked} className={s.compactOnly} />
            {main ? (
              <div className={s.primary} data-fos-actionbar="">
                <Action spec={main} look="primary" blocked={blocked && !main.busy} />
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
      {hasLine ? (
        <p className={cx(t.bodySm, s.line)}>
          {pending ? (
            <span className={s.bone} aria-hidden="true" />
          ) : (
            <>
              {status ? <Lamp status={status.status} label={status.label} size="sm" /> : null}
              {metas.map((m, i) => (
                <span key={`${i}-${m.value}`} className={s.metaItem}>
                  {status || i > 0 ? (
                    <span className={s.dot} aria-hidden="true">
                      ·
                    </span>
                  ) : null}
                  <span className={m.mono ? t.numSm : undefined}>{m.value}</span>
                </span>
              ))}
            </>
          )}
        </p>
      ) : null}
      {tabs ? <Tabs {...tabs} className={cx(s.tabs, tabs.className)} /> : null}
    </header>
  );
}
