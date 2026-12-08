"use client";

import { useRef, type ChangeEvent, type CSSProperties } from "react";
import { Button } from "@/forma/design-system/fos/Button";
import { Field } from "@/forma/design-system/fos/Field";
import { Switch } from "@/forma/design-system/fos/Switch";
import { FormPage } from "@/forma/design-system/fos/layout";
import { useProfileForm, type ProfileState, type ProfileStatus } from "./use-profile-form";

// 基本モジュール「プロフィール」：自分の名前・写真・通知の受け取り方の画面（書き換えない）。
// 形は FOS デザインシステム第18版の画面の型 FormPage（業務）。app/me/page.tsx が AppShell focus の中に置く。
// - 名前は下の保存の帯の「保存する」で保存する（変えた所が 0 のときは押せない。Enter でも保存する）
// - 写真と「メールで受け取る」は押した直後に変え（楽観的）、失敗したら戻してすぐ横に理由を出す。入れた値は消さない。画面全体を描き直さない
// - 結果の文の場所は先に取っておく（ずれゼロ）。ボタンの文字は替えない（aria-busy）
// 保存の動き（窓口・楽観的に変えて戻す・結果の文）は見た目の無いフック useProfileForm（use-profile-form.ts。FORMA のカード LOOK-ZERO-E）。ここは見た目だけ

// 前からの呼び方（profile-form から型 ProfileState を読む）も続けて使えるようにする
export type { ProfileState };
type Status = ProfileStatus;

// 結果の1行（場所は先に取っておく。誤りは stop-ink の文字、済みは ink-muted）
const statusStyle = (s: Status): CSSProperties => ({
  minHeight: "var(--type-body-sm-line-height)",
  fontSize: "var(--type-body-sm-font-size)",
  lineHeight: "var(--type-body-sm-line-height)",
  color: s?.kind === "error" ? "var(--stop-ink)" : "var(--ink-muted)",
});
const row: CSSProperties = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--space-2)" };

export function ProfileForm({ email, initial }: { email: string; initial: ProfileState }) {
  const { state, name, busy, photoStatus, nameStatus, mailStatus, changeName, pickPhoto, removePhoto, saveName, toggleMail, dirty, shown } = useProfileForm(email, initial);
  const fileRef = useRef<HTMLInputElement>(null);

  function onPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    void pickPhoto(file);
  }

  return (
    <FormPage<ProfileState>
      title="自分"
      state={{ kind: "ready", data: state }}
      dirty={busy !== null && busy !== "name" ? 0 : dirty}
      submit={{ label: "保存する", busyLabel: "保存しています", busy: busy === "name", onSubmit: () => void saveName() }}
      result={nameStatus?.kind === "saved" ? { status: "done", children: nameStatus.text } : null}
      sections={(d) => [
        {
          // 最初の区画（題なし）：写真と名前。前の画面と同じ並び
          id: "profile",
          children: (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-4)", minWidth: 0 }}>
                <span
                  aria-hidden="true"
                  style={{
                    display: "grid",
                    placeItems: "center",
                    overflow: "hidden",
                    flex: "none",
                    width: "var(--space-16)",
                    height: "var(--space-16)",
                    borderRadius: "var(--radius-full)",
                    background: "var(--surface-sunk)",
                    color: "var(--ink)",
                    fontSize: "var(--type-heading-font-size)",
                    fontWeight: "var(--type-heading-font-weight)",
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {d.avatarUrl ? <img src={d.avatarUrl} alt="" width={64} height={64} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (Array.from(shown.trim())[0] ?? "?")}
                </span>
                <div style={{ minWidth: 0 }}>
                  <p style={{ margin: 0, fontWeight: "var(--type-heading-font-weight)", overflowWrap: "anywhere" }}>{shown}</p>
                  <p style={{ margin: 0, color: "var(--ink-muted)", fontSize: "var(--type-body-sm-font-size)", lineHeight: "var(--type-body-sm-line-height)", overflowWrap: "anywhere" }}>{email}</p>
                </div>
              </div>
              <div style={row}>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={onPick} hidden />
                <Button variant="quiet" onClick={() => fileRef.current?.click()} disabled={busy !== null && busy !== "photo"} busy={busy === "photo"}>
                  写真を変える
                </Button>
                {d.avatarUrl ? (
                  <Button variant="text" onClick={() => void removePhoto()} disabled={busy !== null}>
                    写真を外す
                  </Button>
                ) : null}
                <span role={photoStatus?.kind === "error" ? "alert" : "status"} style={statusStyle(photoStatus)}>
                  {photoStatus?.text}
                </span>
              </div>
              <Field
                label="名前"
                name="name"
                value={name}
                maxLength={60}
                autoComplete="name"
                onChange={(e) => changeName(e.target.value)}
                error={nameStatus?.kind === "error" ? nameStatus.text : undefined}
              />
            </>
          ),
        },
        {
          id: "notify",
          title: "通知の受け取り方",
          children: (
            <>
              <p style={{ margin: 0, fontSize: "var(--type-body-sm-font-size)", lineHeight: "var(--type-body-sm-line-height)" }}>画面：いつも</p>
              <div style={row}>
                <Switch label="メールで受け取る" checked={d.notifyMail} onChange={(on) => void toggleMail(on)} disabled={busy !== null && busy !== "mail"} />
                <span role={mailStatus?.kind === "error" ? "alert" : "status"} style={statusStyle(mailStatus)}>
                  {mailStatus?.text}
                </span>
              </div>
            </>
          ),
        },
      ]}
    />
  );
}
