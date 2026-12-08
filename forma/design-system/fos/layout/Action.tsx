"use client";
// 押す物（ActionSpec）を、置き場所で決まった見た目（主・弱い・文字・大きな丸）で描く。作り手は variant を渡さない（型だけが渡す）。
// - busy：busyLabel（「予約しています」）にして押せなくする。他の操作を止めるのは型（同じ区画の別の操作に blocked を渡す）
// - confirm：元に戻せない操作。押すと同じ場所が「ActionNote ＋［やめる］［取り消す］」に替わる（ダイアログを開かない。確かめの主は ink の塗りで、赤くしない）。
//   開いたら焦点は「やめる」へ（Enter を2回押しても元に戻せない操作が走らない）。やめると、焦点は元のボタンに戻る
// - href：リンク（next/link）。押せないときは aria-disabled の文字にして、行き先を渡さない。reload のときは <a>（画面を丸ごと読み直す）
import Link from "next/link";
import { useEffect, useId, useRef, useState, type Ref } from "react";
import { ActionDisc, buttonClassName, cx, fosPrimaryProps, Sheet, type ButtonVariant } from "./parts";
import t from "./type.module.css";
import s from "./Action.module.css";
import type { ActionSpec } from "./types";

export type ActionLook = ButtonVariant | "disc";

/** 確かめの段の動き（試験で確かめる純粋な関数）。押す→確かめる→（やめる｜取り消す）。確かめの無い操作は押すとすぐ走る */
export type ConfirmStep = "idle" | "asking";
export type ConfirmEvent = "press" | "cancel" | "confirm";
export function nextConfirm(step: ConfirmStep, event: ConfirmEvent, hasConfirm: boolean): { step: ConfirmStep; run: boolean } {
  if (event === "press") return hasConfirm ? { step: "asking", run: false } : { step: "idle", run: true };
  if (event === "cancel") return { step: "idle", run: false };
  return { step: "idle", run: step === "asking" };
}

/** 押せるか：自分が押せない・返事を待っている・同じ区画の別の操作が返事を待っている、のどれかなら押せない */
export const isPressable = (spec: Pick<ActionSpec, "disabled" | "busy">, blocked = false) => !(spec.disabled || spec.busy || blocked);

function Press({
  spec,
  look,
  onPress,
  label,
  className,
  disabled,
  pressRef,
}: {
  spec: ActionSpec;
  look: ActionLook;
  onPress?: () => void;
  label: string;
  className?: string;
  disabled: boolean;
  pressRef?: Ref<HTMLButtonElement>;
}) {
  // 主（塗りの長丸・大きな丸）には「主は1画面に1つ」の検査（components/fos/rules.ts）が数える印を付ける
  const mark = look === "primary" || look === "disc" ? fosPrimaryProps : {};
  if (spec.href && !spec.confirm) {
    // 行き先の大きな丸は ActionDisc と同じ形のリンク（ActionDisc は <button> だけのため）
    const cls = look === "disc" ? cx(s.disc, className) : buttonClassName(look, "md", className);
    const part = look === "disc" ? { "data-fos": "ActionDisc" } : {};
    if (disabled) {
      return (
        <span className={cls} aria-disabled="true" role="link" {...part} {...mark}>
          {label}
        </span>
      );
    }
    if (spec.reload) {
      // 画面を丸ごと読み直して移る（ログインの入口の窓口・エラーの後のホーム）。next/link は先読みで窓口を叩き、壊れた画面の中の動きも使うため
      return (
        <a href={spec.href} className={cls} {...part} {...mark}>
          {label}
        </a>
      );
    }
    return (
      <Link href={spec.href} className={cls} {...part} {...mark}>
        {label}
      </Link>
    );
  }
  // 返事待ち（busy）は disabled にせず aria-disabled（焦点がボタンから外れて読み上げで位置を失わないように。部品の Button と同じ）。押しても何もしない
  const waiting = Boolean(spec.busy);
  const press = disabled ? undefined : onPress;
  const off = disabled && !waiting;
  if (look === "disc") {
    return (
      <ActionDisc className={className} onClick={press} disabled={off} aria-disabled={waiting || undefined} aria-busy={waiting || undefined}>
        {label}
      </ActionDisc>
    );
  }
  return (
    <button ref={pressRef} type="button" className={buttonClassName(look, "md", className)} onClick={press} disabled={off} aria-disabled={waiting || undefined} aria-busy={waiting || undefined} {...mark}>
      {label}
    </button>
  );
}

export interface ActionProps {
  spec: ActionSpec;
  look: ActionLook;
  /** 同じ区画の別の操作が返事を待っている（型が渡す） */
  blocked?: boolean;
  className?: string;
}

export function Action({ spec, look, blocked = false, className }: ActionProps) {
  const [step, setStep] = useState<ConfirmStep>("idle");
  const noteId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const disabled = !isPressable(spec, blocked);
  const label = spec.busy ? (spec.busyLabel ?? spec.label) : spec.label;
  const asking = Boolean(spec.confirm) && step === "asking" && !spec.busy;

  useEffect(() => {
    if (asking) cancelRef.current?.focus();
    else if (returnFocus.current) {
      returnFocus.current = false;
      triggerRef.current?.focus();
    }
  }, [asking]);

  const go = (event: ConfirmEvent) => {
    const next = nextConfirm(step, event, Boolean(spec.confirm));
    if (event === "cancel") returnFocus.current = true;
    setStep(next.step);
    if (next.run) spec.onClick?.();
  };

  if (asking && spec.confirm) {
    const confirm = spec.confirm;
    return (
      <span className={cx(s.confirm, className)} role="group" aria-describedby={noteId} data-fos-confirm="open">
        <span id={noteId} className={cx(t.bodySm, s.note)}>
          {confirm.note}
        </span>
        <span className={s.confirmButtons}>
          <button ref={cancelRef} type="button" className={buttonClassName("quiet")} onClick={() => go("cancel")}>
            {confirm.cancelLabel ?? "やめる"}
          </button>
          {spec.href ? (
            <Link href={spec.href} className={buttonClassName("primary")} {...fosPrimaryProps}>
              {confirm.confirmLabel}
            </Link>
          ) : (
            <button type="button" className={buttonClassName("primary")} {...fosPrimaryProps} onClick={() => go("confirm")}>
              {confirm.confirmLabel}
            </button>
          )}
        </span>
      </span>
    );
  }

  return <Press spec={spec} look={look} label={label} className={className} disabled={disabled} pressRef={triggerRef} onPress={() => go("press")} />;
}

/** 「その他の操作」。弱い操作の3つ目から（compact では弱い操作の全て）を、下から出る面（Sheet）に並べる。Esc・外を押すと閉じ、焦点は戻る */
export function MoreActions({ actions, label = "その他の操作", blocked = false, className }: { actions: ActionSpec[]; label?: string; blocked?: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  if (actions.length === 0) return null;
  return (
    <span className={className}>
      <button type="button" className={buttonClassName("text")} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        {label}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <span className={s.moreList}>
          {actions.map((a) => (
            <Action
              key={a.label}
              spec={
                a.onClick && !a.confirm
                  ? {
                      ...a,
                      onClick: () => {
                        setOpen(false);
                        a.onClick?.();
                      },
                    }
                  : a
              }
              look="quiet"
              blocked={blocked}
              className={s.moreItem}
            />
          ))}
        </span>
      </Sheet>
    </span>
  );
}
