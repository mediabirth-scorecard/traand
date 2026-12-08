# 環境と自動検査（TRAAND-ST-010）

## 1. 環境変数

値は FORMA がプロダクトの Vercel に置く（検証＝Preview、本番＝Production）。コード・ログ・試験に値を書かない。新しい鍵の名前は作らない（TRAAND-DL-011 access.transport-secrets）。

| 名前 | 使う所 | 無いとき |
| --- | --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | lib/env.ts・forma/modules/login | serverEnv() が名前だけを挙げて止まる |
| SUPABASE_PUBLISHABLE_KEY | lib/env.ts・forma/modules/login | 同じ |
| DATABASE_URL | lib/env.ts・lib/db.ts（postgres の形だけ受ける） | 同じ |
| ALLOWED_EMAIL_DOMAIN | lib/env.ts・forma/modules/login | 社内のドメインを既定にする |
| CRON_SECRET | lib/lunch/cron-auth.ts（定時の窓口の確かめ） | 定時の呼び出しを全て 401 cron_unauthorized で断る（閉じる側） |
| APP_SECRET | 署名などの鍵が要るときだけ、倉庫の app-secret で用途の名前から導く | 鍵を返さず止まる |
| FORMA_MONITOR_* | forma/modules/monitoring | 見張りを送らない |

- 時刻（受付開始 9:00・締め切り 11:30、日本時間）は環境変数にも行にも持たず、lib/lunch/schedule.ts の決まった値で判定する（人の決め TRAAND-DR-034）。
- メールは送らない（TRAAND-DL-011 access.no-inbound-hooks。知らせは画面の表示だけ）。

## 2. 定時の呼び出し

| 窓口 | 時間割（日本時間） | 確かめ |
| --- | --- | --- |
| GET /api/cron/poll-transition | 毎日 9:00・11:30 | `Authorization: Bearer <CRON_SECRET>`（lib/lunch/cron-auth.ts の isCronAuthorized） |
| GET /api/cron/purge | 毎日 3:00 | 同じ |

- 比べは長さによらず同じ時間で行う。社員の Cookie だけでは通さない。
- 窓口と vercel.json の crons は l4-s01 で作る（docs/api-spec.md 3.9・3.10）。

## 3. 自動検査（.github/workflows/ci.yml・PR ごと）

| 検査 | 確かめる物 |
| --- | --- |
| typecheck | 型（next typegen と tsc） |
| lint | 世界基準の関所（トークン・部品・スピナー無し・router.refresh 無し・route segment config 無し） |
| build・test | 試験（vitest）と組み立て、品質の関所（通しの動き・axe の AA・LCP・INP・CLS） |
| parts | 倉庫から取り込んだ部品が書き換わっていないこと、main からの自動の本番公開が止まっていること |
| audit | 本番の部品の脆弱性（high 以上で止める） |
| gitleaks | 履歴の全てに秘密が無いこと |
| migrations | マイグレーションを空の DB に当て、壁の試験を動かす |

## 4. この工程の試験

| 事柄 | 試験のファイル |
| --- | --- |
| 壁（RLS。行を読める人・書ける人） | tests/walls.test.ts・tests/lunch-walls.test.ts・tests/forma-walls/0012_lunch_core.sql |
| データベースの形 | tests/lunch-db-shape.test.ts |
| ログインと権限（役割ごとの判定） | tests/lunch-access.test.ts・tests/lunch-employee.test.ts・tests/login-error.test.ts |
| 環境変数の確かめ | tests/env.test.ts |
| 定時の呼び出しの確かめ | tests/lunch-cron-auth.test.ts |
