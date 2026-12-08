import { AppShell, StateSlot } from "@/forma/design-system/fos/layout";

// 見つからない画面（404）。英語の既定の画面の代わり。ほかの人の物かどうかは言わない。
// 形は FOS デザインシステム第18版の画面の型：AppShell public ＋ StateSlot page の空（0 と Lamp と次の一手1つ）。業務の画面で、色の面は使わない
export default function NotFound() {
  return (
    <AppShell variant="public" product={{ name: "試しの回 2026-12-08", href: "/" }}>
      <StateSlot page skeleton={{ facts: 2 }} state={{ kind: "empty", label: "見つかりませんでした", action: { label: "ホームへ戻る", href: "/" } }}>
        {() => null}
      </StateSlot>
    </AppShell>
  );
}
