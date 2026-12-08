-- 基本モジュール「プロダクトの管理者」1.1.0（FORMA の倉庫から取り込んだもの。このファイルは FORMA が届けるので書き換えない）
-- 検証の画面の通しテスト（FORMA の e2e-staging。auto-join の ⑤「管理者の印のある方は管理者の画面に入れる」）の試しの人 inviter を、管理者として立てる道
-- （FORMA のカード E2E-ADMIN-MARK。FORMA の docs/provisioning.md「検証の試しの人を管理者にする」）。
-- - 立てるのは、FORMA が検証の Supabase にだけサーバーから作る試しの人（メールの名前が forma-e2e-inviter-<記号>、FORMA の印 app_metadata.forma_e2e が true、
--   メールが確かめ済み、身元はメールのログインの1つだけ）だけ。印（raw_app_meta_data）は Supabase の鍵（service role）の管理の窓口でしか書けず、本人は書き換えられない。
--   招かれる人 invitee・印の無い人・Google の人は立たない
-- - 呼ぶのはサーバー（forma/modules/product-admin の claimStagingInviterAdmin）が、Vercel の検証（VERCEL_ENV が preview）で、ログインした人が
--   試しの人 inviter の形のときだけ。本番には試しの人が居ない（FORMA は検証の DB にしか作らない）・本番はメールとパスワードのログインを入れていない・
--   部品「ログイン」は本番で試しの人を通さない・サーバーは preview でしか呼ばない、の4つで閉じる
-- - 試しの人の行は e2e の印（e2e = true）を持ち、最初の1人の決め方（責任者のメール・印 app.product_admin_claims）にも、2人目を足す人にも数えない
--   （試しの人は管理者を足せない。責任者が検証で Google でログインすると、試しの人が居ても最初の1人になれる）
-- - 定義者の権限で動かさない（0007 と同じ。サーバーの接続の持ち主だけが呼べる）。どの役（authenticated・anon・service_role）にも関数を渡さない
-- - 番号は 0008（0007 の後）。今あるプロダクトには、FORMA がひな形の直しの PR で、今ある最大の番号の次に同じ中身で足す（FORMA の production-template.ts）
alter table app.product_admins add column e2e boolean not null default false;

-- 試しの人 inviter か（DB の側の確かめ。部品「ログイン」の isStagingTester と同じ形。ドメインは Hook 0006 が作る時に確かめている）
create or replace function app.is_e2e_inviter(p_user_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = p_user_id
      and u.email_confirmed_at is not null
      and u.email ~ '^forma-e2e-inviter-[a-z]{2,6}@[a-z0-9.-]+$'
      and coalesce(u.raw_app_meta_data -> 'forma_e2e', 'null'::jsonb) = 'true'::jsonb
      and (select count(*) from auth.identities i where i.user_id = u.id) = 1
      and exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'email')
  )
$$;

-- 足す前の確かめ（0007 の物を置き換える）。試しの人の行は、試しの人 inviter のときだけ・足す人なしで入る（印は残さない）。
-- ほかの行は 0007 と同じ。ただし「管理者が居る」「足す人が今の管理者」は、試しの人の行を数えない
create or replace function app.product_admins_guard() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    raise exception 'IMMUTABLE_ROW: update on product_admins';
  end if;
  if new.e2e then
    if new.created_by is not null or not app.is_e2e_inviter(new.user_id) then
      raise exception 'NOT_E2E_INVITER';
    end if;
    return new;
  end if;
  if new.created_by is null then
    if exists (select 1 from app.product_admins a where not a.e2e) then
      raise exception 'PRODUCT_ADMIN_EXISTS';
    end if;
    if exists (select 1 from app.product_admin_claims c where c.reopened_at is null) then
      raise exception 'FIRST_PRODUCT_ADMIN_CLAIMED';
    end if;
    insert into app.product_admin_claims (user_id) values (new.user_id);
  elsif not exists (select 1 from app.product_admins a where a.user_id = new.created_by and not a.e2e) then
    raise exception 'NOT_PRODUCT_ADMIN';
  end if;
  return new;
end
$$;

-- 印を閉じてよいのは、管理者（試しの人を除く）が居ないときだけ（0007 の物を置き換える）
create or replace function app.product_admin_claims_guard() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'IMMUTABLE_ROW: delete on product_admin_claims';
  end if;
  if old.reopened_at is not null or new.reopened_at is null or new.id <> old.id or new.user_id <> old.user_id or new.claimed_at <> old.claimed_at then
    raise exception 'IMMUTABLE_ROW: update on product_admin_claims';
  end if;
  if exists (select 1 from app.product_admins a where not a.e2e) then
    raise exception 'PRODUCT_ADMIN_EXISTS';
  end if;
  return new;
end
$$;

-- 最初の1人を立てる（0007 の物を置き換える。違いは、試しの人の行を「管理者が居る」に数えないことだけ）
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
  if p_user_id is null or v_owner !~ '^[!-~]+$' or v_owner !~ '^[^@]+@[^@]+$' then
    return false;
  end if;
  v_owner := lower(v_owner);
  lock table app.product_admins in share row exclusive mode;
  if exists (select 1 from app.product_admins a where not a.e2e) or exists (select 1 from app.product_admin_claims c where c.reopened_at is null) then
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

-- 印を閉じる（0007 の物を置き換える。違いは、試しの人の行を「管理者が居る」に数えないことだけ）
create or replace function app.reopen_first_product_admin_claim()
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  lock table app.product_admins in share row exclusive mode;
  if exists (select 1 from app.product_admins a where not a.e2e) then
    raise notice 'PRODUCT_ADMIN_EXISTS: reopen_first_product_admin_claim did nothing';
    return false;
  end if;
  update app.product_admin_claims set reopened_at = now() where reopened_at is null;
  return found;
end
$$;

-- 試しの人 inviter を管理者に立てる。立てた（もう立っている）ら true、試しの人 inviter でなければ false。投げない
create or replace function app.claim_e2e_product_admin(p_user_id uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if p_user_id is null or not app.is_e2e_inviter(p_user_id) then
    return false;
  end if;
  insert into app.product_admins (user_id, created_by, e2e) values (p_user_id, null, true) on conflict (user_id) do nothing;
  return exists (select 1 from app.product_admins a where a.user_id = p_user_id and a.e2e);
end
$$;

revoke all on function app.is_e2e_inviter(uuid) from public, anon, authenticated, service_role;
revoke all on function app.claim_e2e_product_admin(uuid) from public, anon, authenticated, service_role;
revoke all on function app.claim_first_product_admin(uuid, text) from public, anon, authenticated, service_role;
revoke all on function app.reopen_first_product_admin_claim() from public, anon, authenticated, service_role;
revoke all on function app.product_admins_guard() from public, anon, authenticated, service_role;
revoke all on function app.product_admin_claims_guard() from public, anon, authenticated, service_role;
