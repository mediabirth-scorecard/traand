-- 基本モジュール「プロフィール」1.0.0（FORMA の倉庫から取り込んだもの）
-- 自分の名前・アイコンの写真・通知の受け取り方。読むのは本人だけ（RLS）。書くのはサーバーの窓口だけ
create table app.profiles (
  user_id      uuid primary key,
  name         text check (name is null or char_length(name) between 1 and 40),
  avatar_path  text check (avatar_path is null or avatar_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(png|jpg|webp)$'),
  -- 知らせは画面にはいつも出す。メールで受け取るかだけを本人が決める
  notify_mail  boolean not null default true,
  version      integer not null default 1,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger profiles_touch before update on app.profiles for each row execute function app.touch_updated_at();

alter table app.profiles enable row level security;
revoke all on app.profiles from public, anon, authenticated;
grant select on app.profiles to authenticated;
create policy profiles_select on app.profiles for select to authenticated using (user_id = auth.uid());

-- 自分のフォルダか（avatars/<auth.uid()>/<乱数>.<拡張子>）
create or replace function app.avatar_owned(p_name text) returns boolean
language sql stable set search_path = app, pg_catalog, pg_temp as $$
  select auth.uid() is not null
     and split_part(p_name, '/', 1) = auth.uid()::text
     and p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(png|jpg|webp)$'
$$;
grant execute on function app.avatar_owned(text) to authenticated;

-- 写真の置き場 avatars（非公開・1MB・PNG／JPEG／WebP）。見る・置く・消すは自分のフォルダだけ。上書きはさせない。
-- Storage の表がない DB では作らない
do $$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    raise notice 'storage がない DB なので、avatars の置き場は作らない';
    return;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'storage' and table_name = 'buckets' and column_name = 'allowed_mime_types') then
    execute $q$
      insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      values ('avatars', 'avatars', false, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
      on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types
    $q$;
  else
    execute $q$insert into storage.buckets (id, name, public) values ('avatars', 'avatars', false) on conflict (id) do update set public = false$q$;
  end if;
  execute 'drop policy if exists avatars_select on storage.objects';
  execute 'drop policy if exists avatars_insert on storage.objects';
  execute 'drop policy if exists avatars_delete on storage.objects';
  execute $q$create policy avatars_select on storage.objects for select to authenticated using (bucket_id = 'avatars' and app.avatar_owned(name))$q$;
  execute $q$create policy avatars_insert on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and app.avatar_owned(name))$q$;
  execute $q$create policy avatars_delete on storage.objects for delete to authenticated using (bucket_id = 'avatars' and app.avatar_owned(name))$q$;
end $$;
