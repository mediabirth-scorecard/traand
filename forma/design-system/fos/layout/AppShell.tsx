// AppShell（枠、設計 2.1）。全ての画面の外側に1つ。<main> と行き先の <nav> は AppShell だけが描く。
// - app（既定）：wide は横の行き先（240）、compact は上の帯（56）＋下の行き先（64、pinned の4つまで＋「その他」）
// - focus：Wizard・FormPage の入力の途中。行き先を隠し、上の帯に名前と「やめる」だけ（compact で下の行き先を出さない）
// - public：ログイン・書類。上の帯に名前だけ
// 行き先は文字だけ（決め D4。DS に絵の印が無いため）。件数は num-sm の等幅を surface-sunk の長丸に。件数を赤で塗らない。
// 行き先は全て同じ重さで、主のボタン（塗り）を置かない。「その他」は部品の Sheet（焦点の閉じ込め・Esc・閉じると焦点が戻る）。
// 枠の区画の印は data-fos-shell-region（型の区画の data-fos-region と混ざらないように分ける）。
import Link from "next/link";
import { cx, Notice } from "./parts";
import { Account, NavList, ShellBars } from "./ShellBars";
import s from "./AppShell.module.css";
import t from "./type.module.css";
import { layoutRule } from "./guard";
import type { AppShellProps } from "./types";

export function AppShell({ variant = "app", product, nav, current, account, help, signOut, exit, toast, children }: AppShellProps) {
  // 型を入れずに中身を直に書く（<main>・<div> などをそのまま渡す）のを止める。作り手の部品で型を包むのはよい
  layoutRule(typeof children?.type !== "string", "AppShell の中には骨組みの型（ListPage・DetailPage・FormPage・Wizard・FaceHome・StateSlot page）を1つ入れてください。要素を直に書けません。");
  const items = variant === "app" ? (nav ?? []) : [];
  if (variant === "app") layoutRule(items.length > 0, "AppShell variant=\"app\" には nav が要ります。");
  const pinnedAll = items.filter((x) => x.pinned);
  layoutRule(pinnedAll.length <= 4, `下の行き先（pinned）は 4 つまでです（${pinnedAll.length}）。`);
  const pinned = pinnedAll.slice(0, 4);
  const rest = items.filter((x) => !pinned.includes(x));
  if (variant === "focus") layoutRule(exit !== undefined, "AppShell variant=\"focus\" には exit（「やめる」）が要ります。");

  return (
    <div className={cx(s.shell, s[variant])} data-fos-shell={variant}>
      <a href="#fos-main" className={cx(t.bodySm, s.skip)}>
        本文へ
      </a>

      <ShellBars variant={variant} product={product} nav={items} current={current} account={account} help={help} signOut={signOut} exit={exit} pinned={pinned} rest={rest} />

      {variant === "app" ? (
        <nav className={s.side} aria-label="行き先" data-fos-shell-region="nav">
          <Link href={product.href} className={cx(t.heading, s.brand, s.sideBrand)} data-fos-shell-region="brand">
            {product.name}
          </Link>
          <NavList items={items} current={current} className={s.sideNav} itemClass={s.sideItem} />
          <Account account={account} help={help} signOut={signOut} />
        </nav>
      ) : null}

      <main id="fos-main" className={s.main} data-fos-shell-region="main" tabIndex={-1}>
        {children}
      </main>

      <div className={s.toast} data-fos-shell-region="toast" aria-live="polite">
        {toast ? (
          <Notice status={toast.status ?? "done"} action={toast.action} onClose={toast.onClose} toast>
            {toast.children}
          </Notice>
        ) : null}
      </div>
    </div>
  );
}
