"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * 後から来た物（最初に描いたときに無かった id）にだけ class を付ける。最初からあった物は動かさない。
 * 描く前（useLayoutEffect）に付けるので、着く動きは最初の1コマから始まる。
 */
export function useMarkNew<T extends HTMLElement>(ids: readonly string[], className: string | undefined) {
  const ref = useRef<T>(null);
  const known = useRef<Set<string> | null>(null);
  const key = ids.join("\u0000");
  useLayoutEffect(() => {
    const list = ref.current;
    if (list && known.current && className) {
      for (const el of Array.from(list.querySelectorAll<HTMLElement>("[data-id]"))) {
        if (!known.current.has(el.dataset.id ?? "")) el.classList.add(className);
      }
    }
    known.current = new Set(key ? key.split("\u0000") : []);
  }, [key, className]);
  return ref;
}
