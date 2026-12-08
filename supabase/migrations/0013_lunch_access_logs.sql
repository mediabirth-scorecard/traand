-- TRAAND 0013: access log and write attempts for the lunch poll (docs/api-spec.md 1.5 and 1.6).
-- access_logs: one row per saved write (candidate.create / candidate.remove / candidate.restore / vote.create / employee.role_change).
--   Holds only the employee row id, the action and the time. No candidate, no name, no mail. Kept 90 days (purged by the cron).
--   Not in app.audit_logs because those rows can never be deleted (90 day retention, TRAAND-DL-008).
-- write_attempts: counts write calls per employee for the rate limit (30 per minute), counted on the server.
-- Both tables are server-only: browser roles get no privileges and the select policy is false.

create table app.access_logs (
  id           uuid primary key default gen_random_uuid(),
  employee_id  uuid not null references app.employees (id) on delete cascade,
  action       text not null,
  created_at   timestamptz not null default now(),
  constraint access_logs_action_check check (action in ('candidate.create', 'candidate.remove', 'candidate.restore', 'vote.create', 'employee.role_change'))
);

create table app.write_attempts (
  id            uuid primary key default gen_random_uuid(),
  employee_id   uuid not null references app.employees (id) on delete cascade,
  attempted_at  timestamptz not null default now()
);

create index access_logs_created_idx on app.access_logs (created_at);
create index access_logs_employee_idx on app.access_logs (employee_id);
create index write_attempts_employee_time_idx on app.write_attempts (employee_id, attempted_at);
create index write_attempts_time_idx on app.write_attempts (attempted_at);

alter table app.access_logs enable row level security;
alter table app.write_attempts enable row level security;

revoke all on app.access_logs from public, anon, authenticated;
revoke all on app.write_attempts from public, anon, authenticated;

create policy access_logs_select on app.access_logs for select to authenticated using (false);
create policy write_attempts_select on app.write_attempts for select to authenticated using (false);

comment on table app.access_logs is 'アクセス記録。社員の行の番号と操作と日時だけ（選んだ候補・名前・メールは持たない）。記録した日から90日で消す。読み書きはサーバーだけ';
comment on table app.write_attempts is '書き込みの回数の制限（1人1分に30回まで）を数える行。読み書きはサーバーだけ';
