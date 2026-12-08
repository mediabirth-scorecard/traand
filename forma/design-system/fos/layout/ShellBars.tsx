"use client";
// AppShell の上の帯（compact の app・focus・public）と、compact の下の行き先・「その他」の面（Sheet）。
// 開け閉めの状態を持つのでここだけクライアントで動く（AppShell の props は全て文字の値で、サーバーの画面からそのまま渡せる）。
import Link from "next/link";
import { useState } from "react";
import { cx, Sheet } from "./parts";
import s from "./AppShell.module.css";
import t from "./type.module.css";
import type { AppShellProps, NavItem } from "./types";

export function Count({ n }: { n?: number }) {
  if (!n || n <= 0) return null;
  return (
    <span className={cx(t.numSm, s.count)} aria-label={`${n.toLocaleString("ja-JP")} 件`}>
      {n > 999 ? "999+" : n.toLocaleString("ja-JP")}
    </span>
  );
}

/** 区切りの小見出しごとに分ける（group の無い物が先、group は出てきた順） */
export function grouped(items: NavItem[]): Array<{ group: string | null; items: NavItem[] }> {
  const out: Array<{ group: string | null; items: NavItem[] }> = [{ group: null, items: [] }];
  for (const it of items) {
    const g = it.group ?? null;
    let bucket = out.find((b) => b.group === g);
    if (!bucket) {
      bucket = { group: g, items: [] };
      out.push(bucket);
    }
    bucket.items.push(it);
  }
  return out.filter((b) => b.items.length > 0);
}

export function NavList({ items, current, className, itemClass, onPick }: { items: NavItem[]; current?: string; className?: string; itemClass: string; onPick?: () => void }) {
  return (
    <div className={className}>
      {grouped(items).map((g) => (
        <div key={g.group ?? ""} className={s.navGroup}>
          {g.group ? <span className={cx(t.label, s.groupLabel)}>{g.group}</span> : null}
          <ul className={s.navList} aria-label={g.group ?? undefined}>
            {g.items.map((it) => (
              <li key={it.id}>
                <Link href={it.href} className={cx(t.bodySm, itemClass)} aria-current={it.id === current ? "page" : undefined} onClick={onPick}>
                  <span className={t.clip}>{it.label}</span>
                  <Count n={it.count} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function Account({ account, help, signOut, onPick }: Pick<AppShellProps, "account" | "help" | "signOut"> & { onPick?: () => void }) {
  if (!account && !help && !signOut) return null;
  return (
    <div className={s.account} data-fos-shell-region="account">
      {account ? (
        <Link href={account.href} className={s.accountLink} onClick={onPick}>
          <span className={cx(t.bodySm, s.accountName, t.clip)}>{account.name}</span>
          <span className={cx(t.bodySm, s.muted, t.clip)}>{account.email}</span>
        </Link>
      ) : null}
      {help ? (
        <Link href={help.href} className={cx(t.bodySm, s.plainLink)} onClick={onPick}>
          {help.label}
        </Link>
      ) : null}
      {signOut ? (
        <form action={signOut.action} method="post" className={s.signOut}>
          <button type="submit" className={cx(t.bodySm, s.plainLink)}>
            {signOut.label}
          </button>
        </form>
      ) : null}
    </div>
  );
}

function Avatar({ account }: { account: NonNullable<AppShellProps["account"]> }) {
  const initial = [...account.name.trim()][0] ?? "?";
  return (
    <span className={cx(t.label, s.avatarDot)} aria-hidden="true">
      {account.avatarUrl ? (
        // 顔写真は小さな丸（32px）なので next/image の最適化は使わない。読み上げは押す物の名前（名前・その他）で足りる
        // eslint-disable-next-line @next/next/no-img-element
        <img src={account.avatarUrl} alt="" className={s.avatarPhoto} width={32} height={32} />
      ) : (
        initial
      )}
    </span>
  );
}

type BarsProps = Pick<AppShellProps, "product" | "nav" | "current" | "account" | "help" | "signOut" | "exit"> & { variant: NonNullable<AppShellProps["variant"]>; pinned: NavItem[]; rest: NavItem[] };

export function ShellBars({ variant, product, nav, current, account, help, signOut, exit, pinned, rest }: BarsProps) {
  const [open, setOpen] = useState(false);
  const counted = (nav ?? []).find((x) => (x.count ?? 0) > 0);
  const close = () => setOpen(false);
  return (
    <>
      {/* 上の帯：app は compact だけ、focus・public はどの幅でも */}
      <header className={s.topbar} data-fos-shell-region="topbar">
        <Link href={product.href} className={cx(t.heading, s.brand)} data-fos-shell-region="brand">
          {product.name}
        </Link>
        <span className={s.topEnd}>
          {variant === "app" && counted ? (
            <Link href={counted.href} className={cx(t.bodySm, s.topCount)}>
              <span>{counted.label}</span>
              <Count n={counted.count} />
            </Link>
          ) : null}
          {variant === "app" ? (
            <button type="button" className={s.avatar} aria-haspopup="dialog" aria-expanded={open} aria-label={account ? `${account.name}・その他` : "その他"} onClick={() => setOpen(true)}>
              {account ? <Avatar account={account} /> : <span className={cx(t.bodySm, s.moreText)}>その他</span>}
            </button>
          ) : null}
          {variant === "focus" && exit ? (
            <Link href={exit.href} className={cx(t.bodySm, s.exit)}>
              {exit.label}
            </Link>
          ) : null}
        </span>
      </header>

      {variant === "app" ? (
        <nav className={s.tabbar} aria-label="行き先（下）" data-fos-shell-region="tabbar">
          <ul className={s.tabList}>
            {pinned.map((it) => (
              <li key={it.id} className={s.tabCell}>
                <Link href={it.href} className={cx(t.label, s.tabItem)} aria-current={it.id === current ? "page" : undefined}>
                  <span className={t.clip}>{it.label}</span>
                  <Count n={it.count} />
                </Link>
              </li>
            ))}
            <li className={s.tabCell}>
              <button type="button" className={cx(t.label, s.tabItem)} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
                その他
              </button>
            </li>
          </ul>
        </nav>
      ) : null}

      {variant === "app" ? (
        <Sheet open={open} onClose={close} title="その他">
          <div className={s.sheetBody}>
            {rest.length > 0 ? <NavList items={rest} current={current} itemClass={s.sheetItem} onPick={close} /> : null}
            <Account account={account} help={help} signOut={signOut} onPick={close} />
          </div>
        </Sheet>
      ) : null}
    </>
  );
}
