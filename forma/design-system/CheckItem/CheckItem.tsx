"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "../Button";
import { InlineError } from "../InlineError";
import styles from "./CheckItem.module.css";

export { CHECK_ITEM_VERSION } from "./version";

/** empty：まだ／asking：いま聞いている／done：まとまった（OK） */
export const CHECK_ITEM_STATES = ["empty", "asking", "done"] as const;
export type CheckItemState = (typeof CHECK_ITEM_STATES)[number];

export const CHECK_ITEM_WORDS: Record<CheckItemState, string> = { empty: "まだ", asking: "聞いています", done: "OK" };

export type CheckItemSaveResult = { ok: true } | { ok: false; message: string };

/**
 * 保存の結果で、表示・直す欄・失敗の1行・開け閉め・焦点をどうするか。
 * 成功ならそのまま（開け閉めは押した人のまま）。失敗なら元の表示に戻して入れた文を残し、保存中に閉じられていても開き直して理由を見せる
 */
export function settleSave(
  before: string | null,
  value: string,
  result: CheckItemSaveResult,
): { shown: string | null; draft: string; editing: boolean; error: string | null; reopen: boolean } {
  return result.ok
    ? { shown: value, draft: "", editing: false, error: null, reopen: false }
    : { shown: before, draft: value, editing: true, error: result.message, reopen: true };
}

/** 状態を覚えておき、表示の後に変わったかを返す（最初の表示では changed にしない。一度変わったら changed のまま） */
export function noticeState(prev: CheckItemState, next: CheckItemState, changed: boolean): { prev: CheckItemState; changed: boolean } {
  return { prev: next, changed: changed || prev !== next };
}

/** 読み上げに知らせる1行。変わった後だけ「一文定義：OK」。最初の表示では空（開くたびに全項目を読み上げない） */
export function announceState(label: string, text: string, changed: boolean): string {
  return changed ? `${label}：${text}` : "";
}

/**
 * 焦点をこの項目の中へ移してよいか。焦点がこの項目の中にある時と、どこにも無い時（消えた欄にあった）だけ。
 * 保存の返事を待つ間に別の所で入力を始めていたら、返事が来ても焦点を奪わない
 */
export function mayMoveFocus(root: { contains(node: Node | null): boolean } | null, active: Element | null, body: Element | null): boolean {
  if (!root) return false;
  return active === null || active === body || root.contains(active);
}

export type CheckItemProps = {
  /** 番号（1〜）。ないときは丸だけ */
  no?: number;
  /** 項目の名前（1行。例：「一文定義」） */
  label: string;
  state: CheckItemState;
  /** 状態の言葉を変えるとき（例：「顧客と決める」）。省くと まだ／聞いています／OK */
  word?: string;
  /** まとまった中身。あるときは押すと開く */
  content?: string | null;
  /** その場で直す。渡したときだけ「直す」を出す。窓口に送るのは呼ぶ側（権限は窓口で確かめる） */
  onSave?: (value: string) => Promise<CheckItemSaveResult>;
  /** 直す欄の最大の字数（既定 2000） */
  maxLength?: number;
};

/**
 * 開いて直せる項目（docs/decisions.md「対話の画面の見せ方を作り直す（10/16 01:40）」2）。
 * FORMA 4.0（棚66）：印と「OK」は見せない。まだの項目は名前だけ灰色、埋まった項目は名前が墨になり、中身が 480ms で浮かび上がる（大きさは変えずずれない、動きを減らす設定では動かない）。
 * 言葉は「聞いています」と、word で渡した言葉（例：「提案で決めます」）だけを見せる。「まだ」「OK」は読み上げだけ。
 * 動くのは表示の後に状態が変わった瞬間だけ。開いたときに最初から OK の項目は動かない。
 * 中身があれば押すと開き、「直す」でその場で直せる。保存は先に表示を変え（楽観的）、失敗なら元に戻して理由を押した所のすぐ下に1行。入れた文は消さない。
 * ⌘＋Enter（Ctrl＋Enter）で保存、Esc でやめる
 */
export function CheckItem({ no, label, state, word, content = null, onSave, maxLength = 2000 }: CheckItemProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  // 直した文（保存の返事を待つ間と、親の中身が追いつくまで）。なければ親の中身をそのまま出す
  const [override, setOverride] = useState<string | null>(null);
  const [prevContent, setPrevContent] = useState(content);
  // 表示の後に状態が変わったか（変わった瞬間だけ動かす。最初の表示では動かさない）
  const [prevState, setPrevState] = useState(state);
  const [changed, setChanged] = useState(false);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const body = useRef<HTMLDivElement>(null);
  // 欄を閉じた後（保存・やめる）に「直す」へ焦点を戻す印
  const wantFix = useRef(false);

  // 外から中身が変わったら（AI のまとめが更新された）、直している最中でなければ親の中身に合わせる（描く途中で前の値と比べる形）
  if (content !== prevContent) {
    setPrevContent(content);
    if (!editing && !pending) setOverride(null);
  }
  const shown = override ?? content;

  if (state !== prevState) {
    const next = noticeState(prevState, state, changed);
    setPrevState(next.prev);
    setChanged(next.changed);
  }

  // 欄が開いたら欄へ。ただし焦点がこの項目の外（別の所で入力中）なら動かさない（保存に失敗して開き直したとき）
  useEffect(() => {
    if (editing && mayMoveFocus(root.current, document.activeElement, document.body)) area.current?.focus();
  }, [editing]);

  // 欄を閉じた後（保存の成功・やめる）は、消えた欄の代わりに「直す」へ焦点を戻す（焦点を見失わない）。焦点がこの項目の外なら動かさない
  useEffect(() => {
    const fix = body.current?.querySelector<HTMLButtonElement>("[data-fix]");
    if (wantFix.current && fix) {
      wantFix.current = false;
      if (mayMoveFocus(root.current, document.activeElement, document.body)) fix.focus();
    }
  });

  function closeEditor() {
    setEditing(false);
    setError(null);
    wantFix.current = true;
  }

  const openable = Boolean(shown);
  const text = word ?? CHECK_ITEM_WORDS[state];

  async function save() {
    if (!onSave || pending) return;
    const value = draft.trim();
    if (!value) return;
    const before = shown;
    setPending(true);
    setError(null);
    setOverride(value);
    setEditing(false);
    wantFix.current = true;
    const result = await onSave(value).catch((): CheckItemSaveResult => ({ ok: false, message: "保存できませんでした。もう一度押してください。" }));
    setPending(false);
    // 失敗：表示を戻し、入れた文を残したまま欄を開き直す
    const next = settleSave(before, value, result);
    setOverride(next.shown === content ? null : next.shown);
    setDraft(next.draft);
    setEditing(next.editing);
    setError(next.error);
    if (next.reopen) setOpen(true);
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void save();
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeEditor();
    }
  }

  const head = (
    <>
      <span className={styles.mark} aria-hidden="true">
        {state === "done" ? (
          <svg viewBox="0 0 24 24" width="12" height="12" className={styles.check} focusable="false">
            <path d="M5 12l4 4 10-10" />
          </svg>
        ) : (
          (no ?? "")
        )}
      </span>
      <span className={styles.label}>{label}</span>
      {/* key で言葉が変わったときだけ、静かに出し直す（読み上げは下の消えない欄で知らせる） */}
      <span key={text} className={styles.word} data-word={word ? "custom" : undefined}>
        {text}
      </span>
    </>
  );

  return (
    <div ref={root} className={styles.item} data-state={state} data-changed={changed || undefined} data-open={open || undefined} data-pending={pending || undefined}>
      {openable ? (
        <button type="button" className={`${styles.head} ${styles.headButton}`} aria-expanded={open} aria-controls={`${id}-body`} onClick={() => setOpen((v) => !v)}>
          {head}
        </button>
      ) : (
        <div className={styles.head}>{head}</div>
      )}
      {openable && open ? (
        <div id={`${id}-body`} ref={body} className={styles.body}>
          {editing ? (
            <div className={styles.editor}>
              <label htmlFor={`${id}-text`} className={styles.srOnly}>
                {label}を直す
              </label>
              <textarea
                ref={area}
                id={`${id}-text`}
                className={styles.textarea}
                rows={3}
                maxLength={maxLength}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onKey}
              />
              <div className={styles.actions}>
                <Button size="sm" onClick={() => void save()} disabled={!draft.trim()}>
                  保存する
                </Button>
                <Button size="sm" variant="text" onClick={closeEditor}>
                  やめる
                </Button>
              </div>
            </div>
          ) : (
            <>
              <p className={styles.content}>{shown}</p>
              {onSave ? (
                <Button
                  data-fix=""
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setDraft(shown ?? "");
                    setEditing(true);
                  }}
                >
                  直す
                </Button>
              ) : null}
            </>
          )}
          {error ? <InlineError>{error}</InlineError> : null}
        </div>
      ) : null}
      {/* 読み上げの欄は作り直さず置いたままにし、中身だけを変える（作り直すと読み上げで OK が伝わらない） */}
      <span className={styles.srOnly} aria-live="polite">
        {announceState(label, text, changed)}
      </span>
    </div>
  );
}
