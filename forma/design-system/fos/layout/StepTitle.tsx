"use client";
// Wizard の段の題。段が替わったら（選ぶと次へ進んだ・戻った）焦点を新しい段の題へ移し、読み上げに新しい段を知らせる。
// 最初に画面を開いたときは焦点を動かさない（読み込みのたびに焦点を奪わない）。
import { useEffect, useRef } from "react";

/** 焦点を移すか：前に描いた段があり、それと違う段になったときだけ */
export const shouldFocusStep = (prev: string | null, next: string) => prev !== null && prev !== next;

export function StepTitle({ stepId, title, className }: { stepId: string; title: string; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const prev = useRef<string | null>(null);
  useEffect(() => {
    if (shouldFocusStep(prev.current, stepId)) ref.current?.focus();
    prev.current = stepId;
  }, [stepId]);
  return (
    <h1 ref={ref} tabIndex={-1} className={className}>
      {title}
    </h1>
  );
}
