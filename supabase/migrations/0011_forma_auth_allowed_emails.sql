-- TRAAND 0011：社内のドメイン（@mediabirth.co.jp）のほかに、FORMA の管理者が1件ずつ許したメールの人も作ってよい・ログインしてよい（FORMA のひな形。FORMA の #1062）
-- 管理者 2026-10-21 17:47「Bだと助かります」：個人の Gmail など。許していない人は今までどおり作らない・入れない。
-- 番号は 0011（SALON はプロダクトの 0010_salon_core.sql を持つので、その後に当たるように）。このファイルは FORMA が届けるので書き換えない
--
-- 許すメールの一覧は、関数 forma_auth.allowed_emails() の中身として置く（ここでは空の一覧で作る）。
-- 一覧を変えるのは FORMA だけ：FORMA の管理者が FORMA の画面で足す・外すと、FORMA が Supabase の管理の窓口から、この関数の中身だけを決まった形の1文で
-- 書き換え（ASCII の小文字・決まった形のメールだけを並べる）、読むだけの SQL で中身を確かめる（FORMA の lib/provisioning/product-allowlist.ts）。
-- 表を作らないのは、このプロダクトの壁のテスト（tests/rls-wall.test.ts）の決まり「表は app にだけ」「表に渡すのは authenticated への select だけ」を崩さないため。
-- 置き場は Hook だけのスキーマ forma_auth（データの窓口 Data API に出さない）。アプリの置き場 app には触らない（app を使えるのは authenticated だけ）。
-- 関数を呼べるのは Supabase Auth（supabase_auth_admin。Hook から）と、持ち主の postgres（このプロダクトの画面のサーバー。倉庫の login のログインの確かめ）だけ。
-- 画面の窓口（anon・authenticated）・サーバーの鍵（service_role）・public からは呼べない。定義者の権限では動かさない（security definer なし）・search_path は空。
-- メールの見方は 0006 と同じ：ASCII の見える文字だけ・小文字にしてからちょうど同じか（Gmail の点や + を読み替えない。似た字は ASCII でないので断る）

create schema if not exists forma_auth;
revoke all on schema forma_auth from public, anon, authenticated, service_role;

create or replace function forma_auth.allowed_emails()
returns text[]
language sql
stable
set search_path = ''
as $$ select array[]::text[] $$;

revoke all on function forma_auth.allowed_emails() from public, anon, authenticated, service_role;
grant execute on function forma_auth.allowed_emails() to supabase_auth_admin;

-- Hook の関数（0006 の物を、この一覧も読む形に置き換える）。返す形は 0006 と同じ
create or replace function forma_auth.forma_before_user_created(event jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_raw text := btrim(coalesce(event #>> '{user,email}', ''));
  v_email text;
  v_parts text[];
begin
  -- ASCII の見える文字だけのメールを見る（ASCII でない文字は、lower で ASCII の文字に落ちる物がある：İ → i、K（ケルビン）→ k。それより前に断る）
  if v_raw !~ '^[!-~]+$' then
    return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'Sign ups are limited to the company domain.'));
  end if;
  v_email := lower(v_raw);
  v_parts := string_to_array(v_email, '@');
  if coalesce(array_length(v_parts, 1), 0) = 2 and v_parts[1] <> '' then
    -- 社内のドメインと同じ（下のドメイン・後ろの点も違う物として断る。ひな形の emailDomainOf と同じ見方）
    if v_parts[2] = 'mediabirth.co.jp' then
      return '{}'::jsonb;
    end if;
    -- FORMA の管理者が許したメールとちょうど同じ
    if v_email = any(forma_auth.allowed_emails()) then
      return '{}'::jsonb;
    end if;
  end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'Sign ups are limited to the company domain.'));
end
$$;

revoke all on function forma_auth.forma_before_user_created(jsonb) from public, anon, authenticated, service_role;
grant usage on schema forma_auth to supabase_auth_admin;
grant execute on function forma_auth.forma_before_user_created(jsonb) to supabase_auth_admin;
