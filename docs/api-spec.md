# ⑧ API仕様（試しの回 2026-12-08）

この文書は、窓口（API）の道・動詞・入出力の型・エラーの形・認可を、作る前に確定する物です。
もとにした正本：TRAAND-DL-011（1つの設計図：窓口の面・誰が何をできるか・決めた事の一覧）、TRAAND-DL-008（⑦ 業務ルール）、TRAAND-DL-007（⑥ 権限表）、TRAAND-DL-006（④ 状態遷移）、TRAAND-DL-004（⑤ ER図）、TRAAND-DL-012（⑨ UX）。
窓口を作るのは l4-s01（⑫ 本実装）です。この文書は窓口の約束だけを決めます。

## 0. 窓口の一覧（TRAAND-DL-011#2 のとおり。これ以外の窓口は置かない）

| 動詞 | 道 | 設計図の ID | 呼ぶ人 |
| --- | --- | --- | --- |
| POST | /api/session | api.session | 社内の認証を通った社員 |
| GET | /api/polls/today | api.polls-today | 社内の認証を通った社員 |
| GET | /api/polls/today/candidates | api.candidates-list | 社内の認証を通った社員 |
| POST | /api/polls/today/candidates | api.candidates-create | 社内の認証を通った社員 |
| DELETE | /api/candidates/{id} | api.candidates-delete | 登録した本人・総務部長 |
| POST | /api/candidates/{id}:restore | api.candidates-restore | 登録した本人・総務部長 |
| POST | /api/polls/today/votes | api.votes-create | 社内の認証を通った社員 |
| GET | /api/polls/today/tally | api.tally | 社内の認証を通った社員 |
| GET | /api/cron/poll-transition | api.cron-poll-transition | FORMA の時間割（CRON_SECRET） |
| GET | /api/cron/purge | api.cron-purge | FORMA の時間割（CRON_SECRET） |

- 書き出し（CSV など）の窓口は置かない（access.no-export）。
- 外からの知らせを受ける口（Webhook）は置かない（access.no-inbound-hooks）。
- アクセス記録を見る窓口・役割を変える窓口は置かない（画面を作らず、決められた手順で行う。access.audit-log-view・access.role-change）。
- {id}:restore は Next.js の動的な区切りにならないため、`app/api/candidates/[id]/route.ts` の POST の中で `id.endsWith(":restore")` の字面で振り分ける。DELETE は `:restore` の付かない id だけを受ける。

## 1. 共通の約束

### 1.1 時刻

- 時刻はすべて日本時間（Asia/Tokyo）で扱う。判定は画面の時計ではなくサーバーの時刻で行う（TRAAND-DL-008）。
- 今日の投票日 = サーバーの時刻を日本時間にした日付（poll_date、`YYYY-MM-DD`）。
- 受付開始 = poll_date の 09:00:00、締め切り = poll_date の 11:30:00（固定。どの役割も変えられない。窓口に時刻を変える入力は無い）。
- 「締め切り前」= サーバーの時刻 < 11:30:00。11:29:59 は前、11:30:00 ちょうどは後（TRAAND-DL-008「締め切りの瞬間」）。
- 受付中かどうか = status が open で、かつ 09:00:00 ≦ サーバーの時刻 < 11:30:00。

### 1.2 投票日の状態の自動の移り（共通の処理）

- status は pending → open → closed の一方向だけに進み、戻らない（TRAAND-DL-006）。
- 移すのは時刻だけで、人の操作では動かない。どの窓口にも status を入力として受ける欄は無い。
- 共通の処理「時刻に合わせて進める」：今の時刻が 09:00:00 以降なら pending を open に、11:30:00 以降なら pending・open を closed に進める。前の状態へは決して戻さない。
- この処理は定時の窓口（/api/cron/poll-transition）が行う。加えて、書き込みの窓口（候補の登録・消す・戻す・投票）と読む窓口（/api/polls/today・candidates・tally）は、投票日の行を読むときに同じトランザクションで同じ処理を当てる。定時の呼び出しが数分遅れても、9:00:00 の投票が保存され、11:30:00 の投票が拒まれるようにするため（TRAAND-DL-008 の具体例）。
- 今日の投票日の行が無いときは、poll_date を今日にして pending で作る（poll_date の一意で、同時に作ろうとしても1行だけ。既にあれば作らない）。作った直後に上の処理を当てる。

### 1.3 認証と社員

- 社員の窓口は、社内の認証（倉庫の login モジュールのセッション Cookie）を通った人だけが呼べる。Cookie が無い・切れた・検証に通らないときは 401 `unauthenticated` を返す。画面は 401 を受けたら社内の認証の画面（/login）へ戻す。
- 社員の行（employees）は、社内の認証が渡す識別子（auth_subject）で引く。無ければ POST /api/session と同じ決まりで作る（初めてのアクセスで作る。招待は送らない）。
- 保存する社員の情報は、識別子・役割（role）・status だけ。名前・メールアドレスは受け取らず、保存せず、返さない。
- status が inactive の社員は、どの社員の窓口も 403 `employee_inactive` で断る（TRAAND-DL-006・access.employee-provisioning）。
- 役割は employee / general_affairs / general_affairs_chief の3つ。general_affairs は employee と同じ操作だけができる。総務部長（general_affairs_chief）だけが、ほかの人の候補を消す・戻す。
- 役割・本人・投票日の状態・締め切りの確かめは、すべてサーバーとデータベースで行う。画面で隠すだけにしない（access.server-enforcement）。
- クライアントからデータベースの表（特に投票の行）を直接読む道は閉じる。集計はサーバーで数えて返す（access.tally-view）。

### 1.4 エラーの形

断るときは、HTTP の状態と次の JSON を返す。

```ts
type ApiError = {
  error: {
    code: ErrorCode; // 機械が読む印（下の表の字面のまま）
    message: string; // 画面にそのまま出す短い文
  };
};
```

| code | HTTP | message | 使う窓口 |
| --- | --- | --- | --- |
| unauthenticated | 401 | 文言の一覧で決める（画面は文を出さずに /login へ戻す） | 社員の窓口すべて |
| employee_inactive | 403 | 文言の一覧で決める | 社員の窓口すべて |
| invalid_request | 400 | 文言の一覧で決める | 本文・id の形が合わない物すべて |
| invalid_name | 400 | 1〜50文字で入力してください。 | 候補の登録 |
| duplicate_name | 409 | この名前はすでに登録されています。 | 候補の登録・戻す |
| candidate_limit | 409 | 候補は10件までです。 | 候補の登録・戻す |
| poll_closed | 409 | 投票は締め切りました。 | 候補の登録・消す・戻す・投票 |
| poll_not_open | 409 | 文言の一覧で決める（受付前で投票できないこと） | 投票 |
| already_voted | 409 | 投票済みです。 | 投票 |
| candidate_unavailable | 409 | 文言の一覧で決める（選んだ候補が使えないこと） | 投票 |
| candidate_has_votes | 409 | 文言の一覧で決める（投票が付いた候補は消せないこと） | 消す |
| candidate_not_active | 409 | 文言の一覧で決める（既に消した印が付いていること） | 消す |
| candidate_not_removed | 409 | 文言の一覧で決める（消した印が付いていないこと） | 戻す |
| forbidden | 403 | 文言の一覧で決める | 消す・戻す（本人でも総務部長でもない） |
| not_found | 404 | 文言の一覧で決める | 消す・戻す（今日の投票日の候補に無い id） |
| rate_limited | 429 | 文言の一覧で決める（待つよう伝える文） | 候補の登録・消す・戻す・投票 |
| cron_unauthorized | 401 | なし（固定の短い文） | 定時の窓口 |
| internal_error | 500 | 文言の一覧で決める | すべて |

- 字面が決まっている文（「1〜50文字で入力してください。」「この名前はすでに登録されています。」「候補は10件までです。」「投票は締め切りました。」「投票済みです。」）は completion:button_error_words のとおり。ほかの文は文言の一覧（l3-s03）の言葉を使う。
- 429 には `Retry-After`（秒）を付ける。
- 500 の本文に、中の例外の文・SQL・スタックは入れない。

### 1.5 書き込みの回数の制限（completion:rate_limit）

- 対象：候補の登録・消す・戻す、投票。読む窓口と定時の窓口は対象外。
- 候補の登録も対象にする根拠：人の決め TRAAND-DR-035（TRAAND-DL-011 の completion:rate_limit に従い、候補の登録にも回数の制限（1分30回・429 rate_limited）を戻す。⑦ の外の守りとして認める）。
- 1人（employees の行）につき、対象の書き込みを合わせて1分に30回まで。31回目からは 429 `rate_limited` で受け付けない。
- 数えるのは、確かめを通って処理に入った呼び出し（断った呼び出しも数える）。数える場所はサーバー側（データベース）で、画面には置かない。
- 投票の2回目以降は、回数に関係なく 409 `already_voted` で拒む（回数の確かめより先に「投票済み」を確かめる）。

### 1.6 操作の記録（アクセス記録。completion:operation_log）

- 候補の登録・消す・戻す、投票の書き込みが保存されたとき、同じトランザクションで1行残す。保存されなかったときは残さない。
- 持つ物：識別子（社員の行の番号）・操作・日時（日本時間で読める時刻）だけ。名前とメールは入れない。
- 操作の字面：`candidate.create`・`candidate.remove`・`candidate.restore`・`vote.create`・`employee.role_change`（役割の変更は窓口ではなく決められた手順で行い、その手順で残す）。
- 投票の記録は「投票した」事実だけ。選んだ候補（candidate_id・候補の名前）は入れない。
- アクセス記録は記録した日から90日で消すため、書き換えも削除もできない倉庫の監査ログ（app.audit_logs）には入れず、プロダクトの表に置く（表の形は l4-s01 のマイグレーションで決める）。見られるのは総務部長だけで、見る窓口は置かない。

### 1.7 ログに出さない物（completion:log_exclusions）

- 認証トークン・秘密・リクエスト本文・投票で選んだ候補は、アプリのエラーログにも動作ログにも出さない。
- 識別子はアクセス記録だけに残し、アプリのログには出さない。
- エラーの見張りは倉庫の monitoring モジュールで送る（種類の名前・道の型・回数だけ）。

### 1.8 そのほか

- 本文は JSON（`Content-Type: application/json`）。名前・ID 以外の欄を受け取っても使わない。
- 応答にはキャッシュをさせない（`Cache-Control: no-store`）。集計は投票のたびに最新の数を返すため。
- データベースの問い合わせはすべてパラメータ化する。名前の出力のエスケープは画面（React）が行う。
- 速さ：投票を押してから応答まで1秒以内、集計の更新は投票から3秒以内に画面へ出る（completion:response_time）。同時100人で保つ（completion:concurrent_users）。

## 2. 共通の型

```ts
type PollStatus = "pending" | "open" | "closed"; // 受付前・受付中・締切済み
type Role = "employee" | "general_affairs" | "general_affairs_chief";
type EmployeeStatus = "active" | "inactive";
type CandidateStatus = "active" | "removed";
```

## 3. 窓口ごとの約束

### 3.1 POST /api/session（api.session）

社内の認証を通った社員が初めてアクセスしたときに、社員の行を作る。

- 入力：本文なし（送られても読まない）。名前・メール・役割をクライアントから受け取らない。
- 処理：セッションの識別子（auth_subject）で employees を探す。無ければ、識別子と、社内の認証が渡す役割で作る（status は active）。認証が役割を渡さないときは employee で作る。あれば作らず、今の行を返す（役割をここで書き換えない）。同時に2回呼ばれても行は1つ（auth_subject の一意）。
- 出力：作ったときは 201、あったときは 200。

```ts
type SessionResponse = {
  role: Role;             // 自分の役割（画面が総務部長の「消す」「戻す」を出すために使う）
  status: EmployeeStatus; // 自分の状態
};
```

- 断り：401 `unauthenticated`（画面は /login へ）、403 `employee_inactive`（行はあるが inactive）。
- 識別子そのものは返さない。

### 3.2 GET /api/polls/today（api.polls-today）

今日の投票日の様子を返す。

- 入力：なし。
- 処理：今日の投票日が無ければ pending で作り、1.2 の「時刻に合わせて進める」を当てる。
- 出力 200：

```ts
type PollTodayResponse = {
  poll_date: string;        // "2027-01-12"（日本時間の日付）
  status: PollStatus;       // 上の帯の文字ラベル（受付前・受付中・締切済み）に使う
  candidate_count: number;  // 消した印の付いていない候補の数（0〜10）
  has_voted: boolean;       // 呼んだ社員がこの投票日に投票済みか。選んだ候補は返さない
};
```

- 断り：401 `unauthenticated`、403 `employee_inactive`。

### 3.3 GET /api/polls/today/candidates（api.candidates-list）

今日の候補を登録順に返す。投票の画面の選択肢と、候補の登録の画面の一覧に使う。

- 入力：なし。
- 出力 200：

```ts
type CandidateItem = {
  id: string;            // 候補の番号（uuid）
  name: string;          // 候補の名前
  status: CandidateStatus;
  mine: boolean;         // 呼んだ社員が登録した候補か（登録者の識別子の代わりの印）
  can_remove: boolean;   // 呼んだ社員が今「消す」を押せるか（本人か総務部長・投票0件・締め切り前・active）
  can_restore: boolean;  // 呼んだ社員が今「戻す」を押せるか（本人か総務部長・締め切り前・removed）
  registered_by?: string; // 登録者の識別子。総務部長の呼び出しにだけ付ける
};

type CandidatesResponse = {
  status: PollStatus;
  candidates: CandidateItem[]; // status が active の候補だけ。登録した順（created_at の昇順）
  removed: CandidateItem[];    // 消した印の付いた候補のうち、呼んだ社員が戻せる物だけ（本人の物。総務部長はすべて）。ほかの社員には空の配列
};
```

- 消した印の付いた候補は `candidates` に入れない（投票の選択肢にも集計にも出さない）。`removed` は「戻す」のためだけに添える。
- 登録者の識別子（registered_by）は総務部長の呼び出しにだけ付け、ほかの役割には欄ごと返さない（access.identity-view）。
- 得票数・だれが投票したかは返さない（得票数は集計の窓口だけ）。`can_remove` は投票が付いているかを真偽だけで表す。
- 断り：401 `unauthenticated`、403 `employee_inactive`。

### 3.4 POST /api/polls/today/candidates（api.candidates-create）

今日の投票日に候補を1件登録する。社内の認証を通った社員全員が、受付前（pending）と受付中（open）の間に登録できる。

- 入力：

```ts
type CreateCandidateRequest = { name: string };
```

- 名前の数え方：前後の空白を除いてから、文字（Unicode のコードポイント）で数える。1〜50文字。同名の比べは前後の空白を除いた字面がそのまま同じとき。
- 確かめの順（flow.candidate-register。1つでも外れたら保存しない）：
  1. 本文の形（name が文字列）→ 外れたら 400 `invalid_request`
  2. 投票日の状態：1.2 を当てた後に closed、または締め切り（11:30:00）以降 → 409 `poll_closed`
  3. 名前の長さ 1〜50文字 → 400 `invalid_name`
  4. 同じ投票日の active の候補に同名 → 409 `duplicate_name`（消した印の付いた候補とは比べない）
  5. active の候補が既に10件 → 409 `candidate_limit`（消した印の付いた候補は数えない）
  6. 書き込みの回数 → 429 `rate_limited`（人の決め TRAAND-DR-035。1.5）
- 同時に登録されても10件を超えないよう、投票日の行を `for update` で押さえてから 2〜5 を数え、同じトランザクションで保存する。同名はデータベースの部分一意（poll_id・name、status = active の行だけ）でも守る。
- 保存できたら、アクセス記録に `candidate.create` を残す。
- 出力 201：`{ candidate: CandidateItem }`（mine は true）。
- 断り：401 `unauthenticated`、403 `employee_inactive`、上の表の物。

### 3.5 DELETE /api/candidates/{id}（api.candidates-delete）

候補に消した印を付ける（status を removed、removed_at に今の時刻。行は消さない）。

- 入力：道の {id}（uuid）。本文なし。`:restore` が付いた id は DELETE では受けない（400 `invalid_request`）。
- 確かめの順（1つでも外れたら印を付けない）：
  1. id が uuid の形 → 400 `invalid_request`
  2. 候補が今日の投票日にある → 無ければ 404 `not_found`（別の日の候補も 404）
  3. 呼んだ社員が登録した本人、または総務部長 → 外れたら 403 `forbidden`（総務部 general_affairs も、ほかの人の候補は 403）
  4. 投票日が締め切り前（1.2 を当てた後に closed でなく、11:30:00 より前）→ 外れたら 409 `poll_closed`
  5. 候補が active → 外れたら 409 `candidate_not_active`
  6. 候補に投票が1件も付いていない → 外れたら 409 `candidate_has_votes`
  7. 書き込みの回数 → 429 `rate_limited`
- 消す操作と投票が同時に届いたとき：候補の行を `for update` で押さえてから 6 を数え、同じトランザクションで印を付ける。投票の窓口も同じ候補の行を押さえてから保存するので、先に保存された方だけが通る（投票が先なら消せない。消すのが先なら投票は `candidate_unavailable`）。
- 付けたら、アクセス記録に `candidate.remove` を残す。
- 出力 200：`{ candidate: CandidateItem }`（status は removed）。

### 3.6 POST /api/candidates/{id}:restore（api.candidates-restore）

消した印を外して候補を戻す（status を active、removed_at を空に）。

- 入力：道の {id}（`<uuid>:restore` の字面）。本文なし。`[id]/route.ts` の POST で `id.endsWith(":restore")` のときだけ受け、それ以外の POST は 404 `not_found`。
- 確かめの順（1つでも外れたら戻さない）：
  1. `:restore` を除いた id が uuid の形 → 400 `invalid_request`
  2. 候補が今日の投票日にある → 無ければ 404 `not_found`
  3. 呼んだ社員が登録した本人、または総務部長 → 外れたら 403 `forbidden`
  4. 投票日が締め切り前 → 外れたら 409 `poll_closed`
  5. 候補が removed → 外れたら 409 `candidate_not_removed`
  6. 戻すと active の候補が10件を超える → 409 `candidate_limit`
  7. 同じ投票日の active の候補に同名がある → 409 `duplicate_name`
  8. 書き込みの回数 → 429 `rate_limited`
- 6・7 は登録と同じく投票日の行を `for update` で押さえて数える。
- 戻したら、アクセス記録に `candidate.restore` を残す。
- 出力 200：`{ candidate: CandidateItem }`（status は active）。

### 3.7 POST /api/polls/today/votes（api.votes-create）

今日の候補を1つ選んで投票する。1人1回だけで、取り消しも変更もできない。

- 入力：

```ts
type CreateVoteRequest = { candidate_id: string }; // uuid
```

- 確かめと保存は1つのトランザクションでまとめて行う（確かめの後に締め切りを過ぎても通らない。時刻は保存する時のサーバーの時刻で見る）。順は次のとおり：
  1. 本文の形（candidate_id が uuid）→ 400 `invalid_request`
  2. その社員が active（サーバーの確認(4)）→ 403 `employee_inactive`
  3. 投票日の状態（1.2 を当てた後）：pending、または 09:00:00 より前 → 409 `poll_not_open`。closed、または 11:30:00 以降 → 409 `poll_closed`（サーバーの確認(1)(2)）
  4. この投票日に既に投票がある → 409 `already_voted`（回数の制限に関係なく拒む）
  5. 候補が今日の投票日の active の候補（行を押さえて確かめる。サーバーの確認(3)）→ 外れたら 409 `candidate_unavailable`
  6. 書き込みの回数 → 429 `rate_limited`
- 保存：votes に1行（poll_id・employee_id・candidate_id・voted_at）。poll_id と employee_id の組の一意制約で、同時に2回送られても1件だけ保存する。一意制約に当たった方は 409 `already_voted` を返す（二重の投票は0件）。
- 保存できたら、アクセス記録に `vote.create` を残す（選んだ候補は入れない）。ログにも選んだ候補を出さない。
- 出力 201：

```ts
type CreateVoteResponse = { voted: true }; // 画面は「投票しました」を出して集計へ移る
```

- 選んだ候補は応答にも返さない。投票の取り消し・変更の窓口は置かない。

### 3.8 GET /api/polls/today/tally（api.tally）

今日の集計を、サーバーで投票から数えて返す。全ての役割が、受付前・受付中・締切済みのどの状態でも見られる。

- 入力：なし。
- 処理：今日の投票日が無ければ 3.2 と同じく pending で作る。active の候補ごとに、保存された投票を1票1件として数える。消した印の付いた候補は含めない。
- 並びと順位：得票数の多い順。同票は同じ順位にし、次の順位は同じ順位の数だけとばす（5票・3票・3票・1票 → 1位・2位・2位・4位）。同じ順位の中は登録した順（created_at の昇順）。
- 出力 200：

```ts
type TallyRow = {
  rank: number;  // 順位（1 から）
  name: string;  // 候補の名前
  votes: number; // 得票数
};

type TallyResponse = {
  status: PollStatus;
  counted_at: string; // 数えた時刻（ISO 8601、+09:00）。画面には出さない（決め直し TRAAND-AF-040：名前・得票数・順位だけ）
  rows: TallyRow[];
};
```

- 返すのは候補ごとの名前・得票数・順位だけ。割合（パーセント）・候補の番号・登録者・だれがどの候補に投票したかは返さない（総務部長にも返さない）。
- 投票が0件のときは、全候補を `votes: 0`・`rank: 1` で返す（画面は順位を出さず「まだ投票がありません」と出す。TRAAND-DL-012#3）。
- キャッシュしない。投票が保存された後の呼び出しには、必ずその票が入る。


### 3.9 GET /api/cron/poll-transition（api.cron-poll-transition）

時刻に合わせて、今日の投票日の status を進める（TRAAND-DL-008「投票日の状態の切り替え」）。

- 呼ぶ人：FORMA の時間割だけ。`Authorization: Bearer <CRON_SECRET>` が合うときだけ受ける。合わない・無いときは 401 `cron_unauthorized`（何も変えない）。比べは長さによらず同じ時間で行う。
- 動詞：GET（時間割は GET で呼ぶ）。社員のセッションでは呼べない（社員の Cookie だけでは 401 `cron_unauthorized`）。
- 時間割：毎日 9:00 と 11:30（日本時間）。Vercel の cron は UTC なので `0 0 * * *` と `30 2 * * *`（vercel.json の crons は l4-s01 で書く）。
- 処理：今日の投票日が無ければ pending で作り、1.2 の「時刻に合わせて進める」を当てる。前の日の投票日で closed になっていない物があれば closed に進める。戻す動きは無い。何度呼んでも同じ結果になる（呼び出しが重なっても、遅れても、二重に呼ばれても壊れない）。
- 通知は送らない（メール・チャットへの知らせは行わない。TRAAND-DL-008「知らせ」）。
- 出力 200：

```ts
type PollTransitionResponse = {
  poll_date: string;  // 今日の投票日
  status: PollStatus; // 処理の後の状態
  changed: boolean;   // この呼び出しで状態が進んだか
};
```

- アクセス記録には残さない（人の操作ではないため）。

### 3.10 GET /api/cron/purge（api.cron-purge）

保存期間を過ぎた物を消す（TRAAND-DL-008「保存期間」）。

- 呼ぶ人・断り：3.9 と同じ（CRON_SECRET。合わないときは 401 `cron_unauthorized` で何も消さない）。
- 時間割：毎日1回、日本時間 3:00（`0 18 * * *`。UTC）。
- 消す物：
  - 投票日：作った日（日本時間の日付）から90日たった物。その日の候補と投票を、同じトランザクションで一緒に消す（候補だけ・投票だけが残ることは無い）。例：2027-01-10 に作った投票日は 2027-04-10 の呼び出しで消える。
  - アクセス記録：記録した日（日本時間の日付）から90日たった行。例：2027-01-10 の記録は 2027-04-10 に消える。
- 判定の式：`作った日 + 90日 ≦ 今日（日本時間）` の物を消す。今日の投票日は消さない。
- 消した物を戻す道は無い（戻せる期間は無い）。消した後の集計は見られない。
- 倉庫の監査ログ（app.audit_logs）はこの窓口では触らない（書き換えも削除もできない物のため。アクセス記録は 1.6 のとおりプロダクトの表に置く）。
- 出力 200：

```ts
type PurgeResponse = {
  polls: number;       // 消した投票日の数
  candidates: number;  // 一緒に消した候補の数
  votes: number;       // 一緒に消した投票の数
  access_logs: number; // 消したアクセス記録の数
};
```

- 数だけを返し、識別子・名前は返さない。ログにも出さない。

## 4. 誰がどの窓口を呼べるか（TRAAND-DL-007・TRAAND-DL-008 のまとめ）

| 窓口 | employee | general_affairs | general_affairs_chief | 時間割 |
| --- | --- | --- | --- | --- |
| POST /api/session | ○ | ○ | ○ | × |
| GET /api/polls/today | ○ | ○ | ○ | × |
| GET /api/polls/today/candidates | ○（registered_by は付かない） | ○（registered_by は付かない） | ○（registered_by が付く） | × |
| POST /api/polls/today/candidates | ○（11:30 まで） | ○（11:30 まで） | ○（11:30 まで） | × |
| DELETE /api/candidates/{id} | 自分の候補だけ | 自分の候補だけ | すべての候補 | × |
| POST /api/candidates/{id}:restore | 自分の候補だけ | 自分の候補だけ | すべての候補 | × |
| POST /api/polls/today/votes | ○（9:00〜11:30 前・1回） | ○（同じ） | ○（同じ） | × |
| GET /api/polls/today/tally | ○ | ○ | ○ | × |
| GET /api/cron/poll-transition | × | × | × | ○ |
| GET /api/cron/purge | × | × | × | ○ |

- inactive の社員は、どの社員の窓口も 403 `employee_inactive`。
- だれがどの候補に投票したかを返す窓口は、どの役割にも無い。

## 5. ⑦ 業務ルールとの照らし（TRAAND-DL-008 の行ごと）

| ルール | この文書のどこで守るか |
| --- | --- |
| 受付開始時刻と締め切り | 1.1・3.7 の 3（9:00:00 は保存、8:59:59 は `poll_not_open`） |
| 投票日の状態の切り替え | 1.2・3.9（pending→open→closed の一方向。戻す窓口・入力は無い） |
| 投票を保存するときのサーバーの確認 | 3.7 の 2・3・5（4つの確かめと保存を1つのトランザクションで） |
| 1人1票と二重の投票 | 3.7 の 4 と poll_id・employee_id の一意制約（2回目は `already_voted`、得票数は変わらない） |
| 同時に押したとき | 3.7 の一意制約（先に保存された1件だけ。後は `already_voted`） |
| 投票の取り消し・変更 | 取り消し・変更の窓口を置かない（3.7） |
| 締め切りの瞬間 | 1.1・3.7 の 3（11:29:59 は保存、11:30:00 と 11:30:01 着は `poll_closed`。保存する時のサーバーの時刻で見る） |
| 受付前・締切済みの投票と集計の閲覧 | 3.7 の 3（pending・closed は投票できない）、3.8（どの状態でも集計を返す。8:30 は全候補0票） |
| 候補を登録できる人と時間 | 3.4（全ての役割。pending と open の間。11:30:00 以降は `poll_closed`） |
| 候補の上限 | 3.4 の 5・3.6 の 6（active だけを数えて10件まで。投票日の行を押さえて数えて保存） |
| 候補の名前 | 3.4 の 3・4（1〜50文字、active の同名は `duplicate_name`） |
| 候補を消す・戻せる人 | 3.5 の 3・3.6 の 3（本人か総務部長。general_affairs もほかの人の候補は `forbidden`） |
| 候補を消せる条件と戻せる期間 | 3.5 の 4・6（投票0件・締め切り前）、3.6 の 4（締め切り前だけ戻せる）、3.3・3.8（消した印の付いた候補は選択肢と集計に出さない） |
| 消す操作と投票が同時のとき | 3.5（候補の行を押さえて数える。先に保存された方だけ通る） |
| 集計の更新と表示 | 3.8（毎回数え直し、キャッシュしない。名前・得票数・順位だけ。割合は返さない） |
| 同票のときの表示 | 3.8（同じ順位、次はとばす、同じ順位の中は登録した順） |
| 知らせ | メール・チャットへ送る窓口・処理は無い。3.7 の応答 `{ voted: true }` で画面が「投票しました」を出す |
| 見られる情報と個人情報 | 1.3（名前・メールを受け取らない）、3.3（registered_by は総務部長だけ）、3.7・3.8（だれがどこに投票したかは返さない）、1.6（アクセス記録は総務部長だけ。見る窓口は置かず決められた手順で見る） |
| 保存期間 | 3.10（投票日・候補・投票を作った日から90日で一緒に消す。アクセス記録は記録した日から90日） |
| 費用の上限 | 窓口では扱わない（お金のやりとりの窓口は置かない） |

## 6. この文書に無い物

- 上の 0. の一覧に無い窓口は作らない。足すときは設計図（TRAAND-DL-011）を直してから、この文書を直す。
- 画面の言葉のうち「文言の一覧で決める」とした物は、l3-s03（文言の一覧）で決め、code の字面はこの文書のまま変えない。
