-- TRAAND 0012: lunch poll core tables (TRAAND-DL-004 ER diagram, TRAAND-DL-011 data surface).
-- Decision TRAAND-DR-034: table name lunch_polls (ER diagram); no opens_at / closes_at columns
-- (9:00 and 11:30 JST are fixed values judged on the server).
-- All four tables are server-only: the browser roles get no privileges and the select policy is false.
-- The server (table owner via DATABASE_URL) reads and writes; tally is counted on the server.

create table app.employees (
  id            uuid primary key default gen_random_uuid(),
  auth_subject  text not null,
  role          text not null default 'employee',
  status        text not null default 'active',
  created_at    timestamptz not null default now(),
  constraint employees_auth_subject_unique unique (auth_subject),
  constraint employees_auth_subject_length check (char_length(auth_subject) between 1 and 255),
  constraint employees_role_check check (role in ('employee', 'general_affairs', 'general_affairs_chief')),
  constraint employees_status_check check (status in ('active', 'inactive'))
);

create table app.lunch_polls (
  id          uuid primary key default gen_random_uuid(),
  poll_date   date not null,
  status      text not null default 'pending',
  created_at  timestamptz not null default now(),
  constraint lunch_polls_poll_date_unique unique (poll_date),
  constraint lunch_polls_status_check check (status in ('pending', 'open', 'closed'))
);

create table app.candidates (
  id             uuid primary key default gen_random_uuid(),
  poll_id        uuid not null references app.lunch_polls (id) on delete cascade,
  registered_by  uuid not null references app.employees (id),
  name           text not null,
  status         text not null default 'active',
  removed_at     timestamptz,
  created_at     timestamptz not null default now(),
  constraint candidates_id_poll_unique unique (id, poll_id),
  constraint candidates_name_length check (char_length(name) between 1 and 50),
  constraint candidates_status_check check (status in ('active', 'removed')),
  constraint candidates_removed_at_check check ((status = 'active' and removed_at is null) or (status = 'removed' and removed_at is not null))
);

create table app.votes (
  id            uuid primary key default gen_random_uuid(),
  poll_id       uuid not null references app.lunch_polls (id) on delete cascade,
  employee_id   uuid not null references app.employees (id),
  candidate_id  uuid not null,
  voted_at      timestamptz not null default now(),
  constraint votes_poll_employee_unique unique (poll_id, employee_id),
  constraint votes_candidate_same_poll foreign key (candidate_id, poll_id) references app.candidates (id, poll_id) on delete cascade
);

-- same name twice is not allowed among active candidates of the same poll day
create unique index candidates_active_name_unique on app.candidates (poll_id, name) where status = 'active';
create index candidates_poll_created_idx on app.candidates (poll_id, created_at);
create index votes_candidate_idx on app.votes (candidate_id);
create index lunch_polls_created_idx on app.lunch_polls (created_at);

alter table app.employees enable row level security;
alter table app.lunch_polls enable row level security;
alter table app.candidates enable row level security;
alter table app.votes enable row level security;

revoke all on app.employees from public, anon, authenticated;
revoke all on app.lunch_polls from public, anon, authenticated;
revoke all on app.candidates from public, anon, authenticated;
revoke all on app.votes from public, anon, authenticated;

create policy employees_select on app.employees for select to authenticated using (false);
create policy lunch_polls_select on app.lunch_polls for select to authenticated using (false);
create policy candidates_select on app.candidates for select to authenticated using (false);
create policy votes_select on app.votes for select to authenticated using (false);

comment on table app.employees is '社員。社内の認証が渡す識別子と役割と状態だけを持つ（名前・メールは持たない）。読み書きはサーバーだけ';
comment on table app.lunch_polls is 'その日の投票（1日に1つ）。受付開始9:00と締め切り11:30（日本時間）は固定で行に持たない（TRAAND-DR-034）。読み書きはサーバーだけ';
comment on table app.candidates is 'その日の候補。消した印は status removed と removed_at。読み書きはサーバーだけ';
comment on table app.votes is '投票。保存したら取り消しも変更もしない。だれが何に投票したかはサーバーの外に出さない';
