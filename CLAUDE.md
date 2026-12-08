# 試しの回 2026-12-08（TRAAND）

このリポジトリは FORMA が作ったプロダクトのひな形から始まっています。作業の最初に必ず読んでください。

## 守ること

- FORMA の開発規約（セキュリティ憲法10章）に従います。正本は FORMA のリポジトリの `CLAUDE.md` です
- パスワード・鍵・トークンをコードとログに書きません。秘密情報は GitHub の Environment と Vercel の環境変数にだけ置きます（FORMA が自動で置きます）
- データベースは手で触りません。変更は `supabase/migrations/` のファイルで行います。RLS を外しません
- 認可は必ずサーバーとデータベースで判定します

## FORMA から取り込んだ部品（版つき）

- `forma/design-system/fos/`：FOS デザインシステム第18版（トークン `fos/tokens`・部品 `fos/<部品>`・画面の型 `fos/layout`）。画面はこれで組みます
- `forma/design-system/` の直下の部品（FORMA 4.0）：前の部品です。今ある画面のために残していて、新しい画面では使いません
- `forma/modules/`：基本モジュール（ログイン・監査ログ・通知・承認の流れ・プロフィール・プロダクトの管理者）
- このプロダクトの管理者（オーナー）は `forma/modules/product-admin` で決めます。管理者だけの画面・窓口はサーバーで `requireProductAdmin`（か `productAdminOf`）を通し、DB の policy では `app.product_admins` を見ます。最初の1人は、FORMA に登録した責任者のメール（FORMA が環境変数 `FORMA_PRODUCT_OWNER_EMAIL` に置きます）で Google にログインした人が、自動でなります。作り手は止めて聞かず、SQL の画面で入れず、メールをマイグレーションに書きません。2人目からは管理者が `addProductAdmin` で足します
- メールを送る物を足すときは、必ず `forma/modules/profile` の `sendMailIfWanted` を通します（本人が「メールで受け取る」を止めていれば送りません。画面の通知はいつも出します）
- 版と中身の指紋は `forma.parts.json` にあります。**これらのファイルは書き換えません**（自動検査 `parts` が止めます）。新しい版は FORMA が更新の PR で届けます
- プロダクトで差しかえてよいのは、色と書体だけです。`app/theme.css` に、決められた CSS 変数（地の色・土の地・顔の面・差し色・書体）だけを、決められた3つの段（light の `:root` と dark の2つ）に書きます。墨・状態の色・文字の段・余白・角・影・動き・配置は差しかえません（自動検査 `parts` が止めます）

## 関所の自動の検査（main と検証の住所で動く）

- main に取り込むたびに `.github/workflows/gate.yml` が、壁（`tests/` の名前に wall・rls の試験と DB の目録）・別の利用者の ID（名前に idor）・権限表（名前に permission）・ログインなし・試験用の住所・画面のコードの鍵・静的解析などを確かめます。FORMA はその結果を関所の証跡にします。壁の試験（`tests/` の下の、名前に wall か rls を含む `*.test.ts`）が1件も無いと `walls` は落ちます（DB の目録だけでは合格になりません）
- 検証に公開した版では `.github/workflows/e2e-staging.yml` が、FORMA が検証にだけ作った試しの人2人で「ログイン → 人の招待 → 招待された人のログイン」を画面で通します。招待の操作は `tests/e2e-staging/invite.json` に、招待の画面の住所と押す物を宣言で書きます（`invite`：招く人の画面で招待する・`joined`：招かれた人の画面で入れたことを示す文。形は `.github/e2e-staging/harness.mjs` の先頭）。コードは書きません（台本がデータとして読み、合否は台本が決めます）。検証ではメールを送らないので、招待は画面の中の知らせで受けます。試しの人のメール・パスワードを試験やコードに書きません
- 招待の画面が正本（事業定義）に無いプロダクト（社内のドメインの人は初回ログインで自動で社員になる）は、FORMA が確かめ方を `auto-join` に決めて Environment の `E2E_MODE` に置きます（プロダクトは選べません）。そのときは招待の画面を作らず、`tests/e2e-staging/invite.json` に `{"mode": "auto-join", "home": {"path": …, "text": …}, "admin": {"path": …, "text": …}}` の宣言だけを書きます。text はその画面だけに出る文にし、`$INVITER_EMAIL` などの置き換えは使えません。台本は、ログインしていないと home に入れないこと・既にいる社員も含め、別の社員がログインで入れること・管理者の画面は管理者の印のある方 `E2E_INVITER_EMAIL` だけが入れることを確かめます。宣言の mode が `E2E_MODE` と違えば落ちます

## 画面の組み方（FOS の画面の型）

- 画面は必ず `forma/design-system/fos/layout` の型を1つ使って組みます：`AppShell` の中に `ListPage`・`DetailPage`・`FormPage`・`Wizard`・`FaceHome`・`StateSlot page` のどれか1つ。`<main>`・`<nav>`・`<h1>` は型が描くので、画面で直に書きません
- 業務の画面（一覧・詳細・入力・段で進む）は `ListPage`・`DetailPage`・`FormPage`・`Wizard`、顔の画面（ログインの入口・ホーム・完了）は `FaceHome`（完了は `Wizard` の `done`）。業務と顔は型が決めます
- データを読む区画は5つの状態（読み込み・空・誤り・一部・いっぱい）を `state` で型に渡します。主の操作は1画面に1つ、状態の色の面は業務の画面では使いません
- 型の印（`data-fos-type`・`data-fos-kind`・`data-fos-state`）を、画面の検査と審判が読みます

## 見た目と間の lint

`npm run lint` が次を止めます（FORMA の「世界基準の関所」）。どこを見るかは `scripts/eslint/lint-config.json`、部品の対応は `scripts/eslint/shelf.json` です（どちらも FORMA から届きます。手で書き換えません）。

| 規則 | 止める物 | 代わりに |
| --- | --- | --- |
| `forma/no-raw-style` | トークン以外の文字の大きさ・余白・色（`13px`・`#fff`・style の `padding: 8` など） | `var(--…)` のトークン |
| `forma/use-shelf` | 画面で `<button>`・`<table>` を直に作る、CSS で自前のボタンの見た目を作る | 部品の `Button`（リンクは `buttonClassName()`）・`Table`。新しい画面では `forma/design-system/fos/` の物（棚の対応を FOS に替えるのは FORMA の lint の更新） |
| `forma/no-spinner` | くるくる回る印（1回転の `@keyframes`、spin を含む名前） | 300ms 未満の待ちは印なし、超えたら骨組み（スケルトン） |
| `forma/no-router-refresh` | `router.refresh()` で画面全体を描き直す | 変わった所だけ変える（楽観的な表示＋失敗なら戻す） |

## 組み立ての決まり（cacheComponents）

`next.config.ts` は `cacheComponents` を使います。画面と窓口（`page`・`layout`・`route`・`template`・`default`）に route segment config（`export const dynamic`・`dynamicParams`・`revalidate`・`fetchCache`・`runtime`・`experimental_ppr`）を書くと、組み立て（`next build`）が落ちます。`npm run lint` も書いた所で止めます（`no-restricted-syntax`）。

| 前の書き方 | 代わりに |
| --- | --- |
| `dynamic = "force-dynamic"`・`revalidate = 0` | 消すだけ（置いておかない物は既定で毎回その時に動きます）。何も読まない `GET` の窓口や、時刻・乱数を使う所は、先に `await connection()`（`next/server`）を呼びます |
| `dynamic = "force-static"`・`revalidate = 秒` | 読む所を `"use cache"` を書いた別の関数に分け、`cacheLife` で長さを決めて呼びます（`GET` の関数そのものには書けません） |
| `fetchCache` | 消します。置いておく読み込みだけを `"use cache"` の関数の中に置き、毎回読む物はその外に置きます |
| `dynamicParams` | 消します（`false` で断っていた所は、画面で `notFound()` を呼びます）。`params` を読む所は `<Suspense>` の中の部品に置きます |
| `runtime`（`"nodejs"`・`"edge"`） | 消します（Node.js で動くのが既定です）。端で動かしたい物は `proxy.ts` に置きます |
| `experimental_ppr` | 消します（`cacheComponents` が受け持ちます） |
