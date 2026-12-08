-- 基本モジュール「承認の流れ」1.0.0（FORMA の倉庫から取り込んだもの）
create type app.approval_state as enum ('requested', 'approved', 'sent_back');

create table app.approval_requests (
  id            uuid primary key default gen_random_uuid(),
  target_ref    text not null,
  approver_id   uuid not null,
  requested_by  uuid not null,
  state         app.approval_state not null default 'requested',
  reason        text,
  decided_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint reason_when_sent_back check (state <> 'sent_back' or (reason is not null and length(trim(reason)) > 0))
);
create trigger approval_requests_touch before update on app.approval_requests for each row execute function app.touch_updated_at();

-- 決まった承認（承認・差し戻し）は書き換えられない
create or replace function app.approval_decided_immutable() returns trigger
language plpgsql as $$
begin
  if old.state <> 'requested' then
    raise exception 'IMMUTABLE_ROW: approval already decided';
  end if;
  return new;
end $$;
create trigger approval_requests_decided before update or delete on app.approval_requests for each row execute function app.approval_decided_immutable();

alter table app.approval_requests enable row level security;
revoke all on app.approval_requests from public, anon, authenticated;
grant select on app.approval_requests to authenticated;
create policy approval_requests_select on app.approval_requests for select to authenticated
  using (approver_id = auth.uid() or requested_by = auth.uid());
