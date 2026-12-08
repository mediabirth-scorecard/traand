-- 基本モジュール「通知」1.0.0（FORMA の倉庫から取り込んだもの）
create table app.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null,
  kind        text not null check (kind ~ '^[a-z_.]{2,60}$'),
  target_ref  text not null,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user on app.notifications (user_id, created_at desc);

alter table app.notifications enable row level security;
revoke all on app.notifications from public, anon, authenticated;
grant select on app.notifications to authenticated;
create policy notifications_select on app.notifications for select to authenticated using (user_id = auth.uid());
