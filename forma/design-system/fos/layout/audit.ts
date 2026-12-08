// 画面の型の印を DOM で確かめる（設計 4.3）。ブラウザで動かす物（Playwright の page.evaluate・計画の PR-6 の画面の検査）。
// 返すのは破った決まりの文の並び（空なら合格）。文は作り手と審判に向けた物。
// 部品の印は部品の決まり（components/fos/rules.ts）と同じ：data-fos（部品の名前）・data-fos-primary・data-fos-size・
// data-fos-status-surface・data-fos-signal。型の印は data-fos-type・data-fos-kind・data-fos-state・data-fos-region・data-fos-tone。
import { FACE_ONLY_PARTS } from "./parts";

/** 業務の画面に出てはいけない顔の部品と、極大の数字・面の色（土の地・差し色・ink） */
export const FACE_MARKERS = [
  ...FACE_ONLY_PARTS.map((p) => `[data-fos="${p}"]`),
  '[data-fos="BigNumber"][data-fos-size="hero"]',
  '[data-fos="BigNumber"][data-fos-size="giant"]',
  '[data-fos="BigNumber"][data-fos-size="xl"]',
  "[data-fos-tone]:not([data-fos-tone='surface']):not([data-fos-tone='sunk'])",
].join(", ");
const PRIMARY = "[data-fos-primary]";
const STATUS_SURFACE = "[data-fos-status-surface]";
const PRESSABLE = "a[href], button, summary, select, input:not([type=hidden]), [role=radio], [role=checkbox], [role=tab]";

export interface AuditExpect {
  kind?: "work" | "face";
  type?: string;
  state?: "loading" | "empty" | "error" | "partial" | "ready";
}

function visible(el: Element): boolean {
  if (el.getClientRects().length === 0) return false;
  const st = getComputedStyle(el);
  return st.visibility !== "hidden" && st.display !== "none" && Number(st.opacity) > 0;
}

export function auditScreen(doc: Document = document, expect: AuditExpect = {}): string[] {
  const out: string[] = [];
  const roots = [...doc.querySelectorAll("[data-fos-type]")];
  if (roots.length !== 1) {
    out.push(`骨組みの型が ${roots.length} つあります（1つだけにする）。`);
    if (roots.length === 0) return out;
  }
  const root = roots[0] as HTMLElement;
  const type = root.dataset.fosType;
  const kind = root.dataset.fosKind;
  const state = root.dataset.fosState;
  if (expect.type && type !== expect.type) out.push(`型が ${type} です（screens.json は ${expect.type}）。`);
  if (expect.kind && kind !== expect.kind) out.push(`業務と顔の別が ${kind} です（screens.json は ${expect.kind}）。`);
  if (expect.state && state !== expect.state) out.push(`状態が ${state} です（撮った状態は ${expect.state}）。`);
  if (root.dataset.fosMode !== kind) out.push("data-fos-mode と data-fos-kind が食い違っています。");

  if (kind === "work") {
    const face = [...root.querySelectorAll(FACE_MARKERS)].filter(visible);
    if (face.length > 0) out.push(`業務の画面に顔の部品が ${face.length} つあります（${(face[0] as HTMLElement).dataset.fos ?? face[0].tagName}）。`);
  }
  const primaries = [...doc.querySelectorAll(PRIMARY)].filter(visible);
  if (primaries.length > 1) out.push(`見えている主の操作が ${primaries.length} つあります（1つまで）。`);
  const surfaces = [...doc.querySelectorAll(STATUS_SURFACE)].filter(visible).length;
  if (kind === "work" && surfaces > 0) out.push(`業務の画面に状態の色の面が ${surfaces} つあります（0 にする）。`);
  if (kind === "face" && surfaces > 1) out.push(`状態の色の面が ${surfaces} つあります（1つまで）。`);

  const slots = [...root.querySelectorAll<HTMLElement>("[data-fos-slot]")];
  if (state === "loading" && !slots.some((x) => x.dataset.fosState === "loading")) out.push("読み込みなのに骨組みがありません。");
  if (state === "error" && !slots.some((x) => x.dataset.fosState === "error")) out.push("誤りなのに区画の中に誤りの形がありません。");
  const alerts = slots.filter((x) => x.dataset.fosState === "error" && x.querySelector("[role=alert]")).length;
  if (alerts > 1) out.push(`誤りの文が ${alerts} つあります（上の区画だけが文を出す）。`);

  const width = doc.defaultView?.innerWidth ?? 0;
  const scrollWidth = doc.scrollingElement?.scrollWidth ?? 0;
  if (width > 0 && scrollWidth > width) out.push(`画面全体が横に ${scrollWidth - width}px はみ出しています。`);
  if (width > 0 && width < 1024) {
    for (const el of doc.querySelectorAll(PRESSABLE)) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      // 画面の外に退けてある物（焦点が来たときだけ出る「本文へ」など）は見ない
      if (r.bottom <= 0 || r.right <= 0) continue;
      if (r.height < 43.5 || r.width < 43.5) out.push(`押せる物が小さすぎます（${Math.round(r.width)}×${Math.round(r.height)}、44 以上）：${(el.textContent ?? "").trim().slice(0, 20)}`);
    }
  }
  return out;
}
