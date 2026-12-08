# 試しの回 2026-12-08（TRAAND）

FORMA が自動で用意したプロダクトです。

| 何 | どこ |
| --- | --- |
| リポジトリ | GitHub `mediabirth-scorecard/traand` |
| データベース（検証） | Supabase `traand-staging`（東京） |
| データベース（本番） | Supabase `traand-prod`（東京） |
| 公開先 | Vercel `traand`（東京） |

- 開発の決まりは `CLAUDE.md`
- 取り込んだ部品と版は `forma.parts.json`
- 品質の関所（通しの動き・アクセシビリティ AA・LCP・INP・CLS）は `scripts/quality/`。通しの動きは `tests/e2e/<名前>.e2e.mjs`、計る画面は `tests/e2e/<名前>.screens.json` に足す。`tests/` の下では子の process・終わりの処理・CI の環境のファイルなどを使わない（`scripts/quality/scan.mjs` が落とす）。通しの動きは CI で別の利用者が動かすので、読み込めるのは node の部品と `tests/e2e` の中のファイルだけ
