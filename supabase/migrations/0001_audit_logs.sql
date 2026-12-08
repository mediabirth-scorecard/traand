-- 基本モジュール「監査ログ」1.0.0（FORMA の倉庫から取り込んだもの）
create table app.audit_logs (
  id          bigserial primary key,
  actor_id    uuid,
  actor_kind  text not null check (actor_kind in ('user', 'system', 'ai')),
  action      text not null,
  target      text not null,
  before      jsonb,
  after       jsonb,
  created_at  timestamptz not null default now()
);

create or replace function app.audit_logs_immutable() returns trigger
language plpgsql as $$
begin
  raise exception 'IMMUTABLE_ROW: % on audit_logs', tg_op;
end $$;
create trigger audit_logs_immutable before update or delete on app.audit_logs for each row execute function app.audit_logs_immutable();

alter table app.audit_logs enable row level security;
revoke all on app.audit_logs from public, anon, authenticated;
