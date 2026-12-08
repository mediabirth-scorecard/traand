-- 基本モジュール「プロダクトの管理者」1.0.0（FORMA の倉庫から取り込んだもの。このファイルは FORMA が届けるので書き換えない）
-- このプロダクトの管理者（オーナー）。最初の1人は、FORMA にこのプロダクトを登録したときの責任者のメールで、自動で立てる
-- （FORMA の管理者 2026-10-26 の答え「責任者を最初の管理者に」。FORMA の docs/decisions.md）。
-- - 責任者のメールは FORMA が Vercel の環境変数 FORMA_PRODUCT_OWNER_EMAIL に置く（検証と本番。リポジトリとこのファイルには書かない）
-- - 立てるのはサーバー（forma/modules/product-admin の claimFirstProductAdmin）が、ログインした人のメールが責任者のメールとちょうど同じときに、
--   下の関数 app.claim_first_product_admin を呼んだときだけ。関数は、管理者が1人も居ない・その人が auth.users に居てメールが確かめ済み・
--   Google の身元のメールが同じで Google が確かめた・渡されたメールとちょうど同じ、を DB でも確かめる（認可はサーバーと DB の両方）
-- - 責任者のメールで立てられるのは、このプロダクトで1回だけ。最初の1人を立てると、印（app.product_admin_claims の開いた行）が残り、
--   管理者が0人に戻っても（最後の管理者の auth.users の行が消えた、など）自動では立てない。印は1つだけ（一意の索引。同時に入れても1行）。
--   0人に戻ったときは、FORMA の側で人が立て直す：FORMA の管理者が今の責任者を確かめて段5 をやり直し、プロダクトのリポジトリに
--   「select app.reopen_first_product_admin_claim();」だけのマイグレーションを [要承認] の PR で足す（管理者が居ないときだけ印を閉じる。居れば何もせず false。
--   閉じた行は消さずに残る）。その後、今の責任者が Google でログインして管理者だけの所を開くと、もう一度最初の1人になる（FORMA の docs/provisioning.md）
-- - 2人目からは、今の管理者が足す（app.product_admins.created_by が今の管理者のときだけ入る。DB のトリガーで止める）
-- - 読めるのは本人の行だけ（RLS）。書くのはサーバーだけ（authenticated・anon・service_role には書かせない・関数を呼ばせない）
-- - 番号は 0007（ひな形の 0006 の後、プロダクトが足すマイグレーション 0010 より前）
-- - メールの見方は 0006・0011 と同じ：ASCII の見える文字だけ・小文字にしてからちょうど同じか（Gmail の点や + を読み替えない）
create table app.product_admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  -- 足した管理者。最初の1人（責任者のメールで立てた人）は null
  created_by  uuid,
  created_at  timestamptz not null default now()
);

-- 最初の1人を立てた印。開いた行（reopened_at が null）は1つだけ（一意の索引。同時に2つ入れようとしても、後の方は前の方の確定を待って断られる）。
-- 消さない・書き換えない（閉じる＝reopened_at を入れるのは app.reopen_first_product_admin_claim だけ）
create table app.product_admin_claims (
  id           bigserial primary key,
  user_id      uuid not null,
  claimed_at   timestamptz not null default now(),
  reopened_at  timestamptz
);
create unique index product_admin_claims_one_open on app.product_admin_claims ((true)) where reopened_at is null;

create or replace function app.product_admin_claims_guard() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'IMMUTABLE_ROW: delete on product_admin_claims';
  end if;
  -- 書き換えてよいのは、開いた行を閉じる（reopened_at を入れる）ことだけ。閉じてよいのは管理者が居ないときだけ
  if old.reopened_at is not null or new.reopened_at is null or new.id <> old.id or new.user_id <> old.user_id or new.claimed_at <> old.claimed_at then
    raise exception 'IMMUTABLE_ROW: update on product_admin_claims';
  end if;
  if exists (select 1 from app.product_admins) then
    raise exception 'PRODUCT_ADMIN_EXISTS';
  end if;
  return new;
end
$$;
create trigger product_admin_claims_guard before update or delete on app.product_admin_claims for each row execute function app.product_admin_claims_guard();

alter table app.product_admin_claims enable row level security;
revoke all on app.product_admin_claims from public, anon, authenticated, service_role;
revoke all on sequence app.product_admin_claims_id_seq from public, anon, authenticated, service_role;

-- 足す前の確かめ：最初の1人は、管理者が1人も居なくて、印が開いていないときだけ（入れると同時に印を残す。一意の索引で1回だけ）。
-- 2人目からは、足す人（created_by）が今の管理者のときだけ
create or replace function app.product_admins_guard() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    raise exception 'IMMUTABLE_ROW: update on product_admins';
  end if;
  if new.created_by is null then
    if exists (select 1 from app.product_admins) then
      raise exception 'PRODUCT_ADMIN_EXISTS';
    end if;
    if exists (select 1 from app.product_admin_claims c where c.reopened_at is null) then
      raise exception 'FIRST_PRODUCT_ADMIN_CLAIMED';
    end if;
    -- 印を残す。同時に関数を通らずに入れても、一意の索引で後の方が断られる（最初の1人は1行だけ）
    insert into app.product_admin_claims (user_id) values (new.user_id);
  elsif not exists (select 1 from app.product_admins a where a.user_id = new.created_by) then
    raise exception 'NOT_PRODUCT_ADMIN';
  end if;
  return new;
end
$$;
create trigger product_admins_guard before insert or update on app.product_admins for each row execute function app.product_admins_guard();

alter table app.product_admins enable row level security;
revoke all on app.product_admins from public, anon, authenticated, service_role;
grant select on app.product_admins to authenticated;
create policy product_admins_select on app.product_admins for select to authenticated using (user_id = auth.uid());

-- 最初の1人を立てる。立てたら true、立てなかったら false（もう管理者が居る・メールが違う・確かめられない）。投げない
create or replace function app.claim_first_product_admin(p_user_id uuid, p_owner_email text)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_owner text := btrim(coalesce(p_owner_email, ''));
  v_raw text;
  v_email text;
begin
  -- ASCII の見える文字だけのメールを見る（lower で ASCII の文字に落ちる字を先に断る）
  if p_user_id is null or v_owner !~ '^[!-~]+$' or v_owner !~ '^[^@]+@[^@]+$' then
    return false;
  end if;
  v_owner := lower(v_owner);
  -- 同じ時に2人が立てようとしても、1人だけにする（この関数どうしを順に）
  lock table app.product_admins in share row exclusive mode;
  if exists (select 1 from app.product_admins) or exists (select 1 from app.product_admin_claims c where c.reopened_at is null) then
    return false;
  end if;
  select btrim(coalesce(u.email, '')) into v_raw from auth.users u where u.id = p_user_id and u.email_confirmed_at is not null;
  if v_raw is null or v_raw !~ '^[!-~]+$' then
    return false;
  end if;
  v_email := lower(v_raw);
  if v_email <> v_owner then
    return false;
  end if;
  -- Google の身元で、そのメールを Google が確かめたこと（email_verified。true でも "true" でも同じに読む）
  if not exists (
    select 1 from auth.identities i
    where i.user_id = p_user_id and i.provider = 'google' and lower(i.identity_data ->> 'email') = v_email
      and coalesce(i.identity_data ->> 'email_verified', '') = 'true'
  ) then
    return false;
  end if;
  insert into app.product_admins (user_id, created_by) values (p_user_id, null);
  return true;
end
$$;

-- 管理者が0人に戻ったときだけ、印を閉じて、責任者のメールでもう一度最初の1人を立てられるようにする。プロダクトのリポジトリのマイグレーションから呼ぶ
-- （FORMA の docs/provisioning.md「管理者が0人に戻ったとき」。人が SQL の画面で呼ばない）。閉じた印は true、閉じる印が無ければ false。
-- 管理者が居るときは何もせずに false（印は閉じない）。例外にしない：検証の DB には管理者が居るのがふつうで、例外だと取り込みの db-deploy が落ち、
-- 本番の DB の更新も main の検査で断られる（PR-1149 r2 の点検 低1）。false は db-deploy の記録に notice で残り、手順はそれを見て止まる
create or replace function app.reopen_first_product_admin_claim()
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  lock table app.product_admins in share row exclusive mode;
  if exists (select 1 from app.product_admins) then
    raise notice 'PRODUCT_ADMIN_EXISTS: reopen_first_product_admin_claim did nothing';
    return false;
  end if;
  update app.product_admin_claims set reopened_at = now() where reopened_at is null;
  return found;
end
$$;

revoke all on function app.claim_first_product_admin(uuid, text) from public, anon, authenticated, service_role;
revoke all on function app.reopen_first_product_admin_claim() from public, anon, authenticated, service_role;
revoke all on function app.product_admins_guard() from public, anon, authenticated, service_role;
revoke all on function app.product_admin_claims_guard() from public, anon, authenticated, service_role;
