// FormPage（入力、業務。設計 2.8）。1つの物の値を入れて保存する画面（営業時間・プロフィール）。ListPage の panel の中身もこの形。
// 区画：header（戻る・題。主は置かない）→ summary（0〜3）→ errors（送った後だけ）→ sections（区画ごとに Field）→ savebar（下に固定）
// - 保存は1つ（savebar の主）。変えた所が 0 のときは押せない。返事を待つ間は骨組みにせず主を busy（「保存しています」）にし、やめるも止める
// - 誤りは欄のすぐ下（Field の error）と、上の errors（「n か所を直してください。」＋項目へのリンク）。入れた値は消さない
// - version_conflict は Notice caution「ほかの所で変わりました。」＋「読み直す」
// AppShell は variant="focus" で使う（390 で下の行き先を隠し、指を入力と保存に集める）
import { Action } from "./Action";
import { buttonClassName, cx, fosPrimaryProps, Lamp, Notice } from "./parts";
import { PageHeader } from "./PageHeader";
import { Section } from "./Section";
import { EmptyBlock, ErrorBody, Skeleton } from "./StateSlot";
import { Summary } from "./Summary";
import p from "./page.module.css";
import s from "./FormPage.module.css";
import t from "./type.module.css";
import { layoutRule } from "./guard";
import type { FormPageProps, FormSection } from "./types";

export function FormPage<T = unknown>({
  title,
  back,
  state,
  summary,
  sections,
  dirty,
  errors,
  conflict,
  submit,
  cancel,
  result,
  blank,
  skeleton,
}: FormPageProps<T>) {
  const data = state.kind === "ready" || state.kind === "partial" ? state.data : state.kind === "empty" ? blank : undefined;
  const sum = data !== undefined && summary ? summary(data) : [];
  const list: FormSection[] = data !== undefined ? sections(data) : [];
  const ids = new Set<string>();
  for (const [i, sec] of list.entries()) {
    layoutRule(!ids.has(sec.id), `FormPage の区画の id「${sec.id}」が重なっています。`);
    layoutRule(i === 0 || Boolean(sec.title), `FormPage の区画「${sec.id}」に題が要ります（題を省けるのは最初の区画だけです）。`);
    ids.add(sec.id);
  }
  const canSave = data !== undefined && dirty > 0 && !submit.busy;
  const errs = errors ?? [];

  return (
    <div className={cx(p.page, p.form, "fos-kind-work")} data-fos-type="FormPage" data-fos-kind="work" data-fos-mode="work" data-fos-state={state.kind}>
      <PageHeader title={title} back={back} />
      {state.kind === "loading" && (skeleton?.summary ?? 0) > 0 ? <Summary state={{ kind: "loading" }} max={3} skeletonTiles={skeleton?.summary} /> : null}
      {sum.length > 0 ? <Summary items={sum} max={3} /> : null}
      {result ? (
        <div data-fos-region="result" aria-live="polite">
          <Notice status={result.status ?? "done"}>{result.children}</Notice>
        </div>
      ) : null}
      {conflict ? (
        <div data-fos-region="conflict">
          <Notice status="caution">
            <span className={s.noticeBody}>
              <span>{conflict.message}</span>
              <Action spec={{ label: "読み直す", onClick: conflict.onReload }} look="text" />
            </span>
          </Notice>
        </div>
      ) : null}
      {/* 欄と保存は1つの <form>：欄で Enter を押すと保存する（変えた所が 0・返事待ちのときは送らない）。返事を待つ間は欄を止める */}
      <form
        className={s.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (canSave) submit.onSubmit();
        }}
      >
      {errs.length > 0 ? (
        <div className={s.errors} data-fos-region="errors" role="alert">
          <Lamp status="stop" size="sm" ariaLabel="止まっています" />
          <span className={cx(t.bodySm, s.errorsText)}>{`${errs.length} か所を直してください。`}</span>
          <span className={s.errorLinks}>
            {errs.map((e, i) => (
              <span key={e.fieldId} className={t.bodySm}>
                {i > 0 ? <span aria-hidden="true"> · </span> : null}
                <a href={`#${e.fieldId}`} className={s.errorLink}>
                  {e.label}
                </a>
              </span>
            ))}
          </span>
        </div>
      ) : null}
      <fieldset
        className={s.sections}
        disabled={submit.busy}
        data-fos-region="sections"
        data-fos-slot=""
        data-fos-state={state.kind}
        aria-busy={state.kind === "loading" || submit.busy || undefined}
      >
        {state.kind === "loading" ? (
          <div className={s.loading}>
            <Skeleton shape={{ fields: skeleton?.fields ?? 4 }} />
          </div>
        ) : null}
        {state.kind === "error" ? <ErrorBody message={state.message} retry={state.retry} code={state.code} retryLabel={state.retryLabel} /> : null}
        {state.kind === "empty" ? (
          <EmptyBlock state={state} />
        ) : null}
        {state.kind === "partial" ? (
          <Notice status={state.notice.status ?? "caution"}>
            <span className={s.noticeBody}>
              <span>{state.notice.message}</span>
              {state.notice.action ? <Action spec={state.notice.action} look="text" /> : null}
            </span>
          </Notice>
        ) : null}
        {list.map((sec) => (
          <Section key={sec.id} title={sec.title}>
            <div className={s.fields} id={`section-${sec.id}`}>
              {sec.children}
            </div>
          </Section>
        ))}
      </fieldset>
      <div className={s.savebar} data-fos-region="savebar" data-fos-actionbar="">
        <span className={cx(t.bodySm, s.dirty)}>
          変えた所 <span className={t.numSm}>{dirty.toLocaleString("ja-JP")}</span>
        </span>
        {submit.note ? <span className={cx(t.bodySm, s.note)}>{submit.note}</span> : null}
        <span className={s.buttons}>
          {cancel ? <Action spec={cancel} look="quiet" blocked={submit.busy} className={s.cancel} /> : null}
          <button
            type="submit"
            className={buttonClassName("primary")}
            {...fosPrimaryProps}
            disabled={!canSave && !submit.busy}
            aria-disabled={submit.busy || undefined}
            aria-busy={submit.busy || undefined}
          >
            {submit.busy ? submit.busyLabel : submit.label}
          </button>
        </span>
      </div>
      </form>
    </div>
  );
}
