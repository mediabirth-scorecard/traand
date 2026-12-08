-- TRAAND 0006：新しい人を作ってよいのは、社内のドメイン（@mediabirth.co.jp）のメールの人だけ（FORMA のひな形。FORMA の #1062）
-- Supabase Auth の「Before User Created」の Hook の関数（https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook、2026-10-21 に確かめた）。
-- FORMA は、この関数がその DB に在り supabase_auth_admin だけが呼べることを確かめてから、Hook をこの関数（pg-functions://postgres/forma_auth/forma_before_user_created）に
-- 向けて入れ、読み直して確かめてから「新しい人の登録」を入れる。関数が無い DB では登録を切ったままにする。
-- ほかのドメインの人の Google ログインは、この関数が断るので auth.users に行ができない（ログインの後の確かめ decideSignIn と Google の hd はそのまま）。
-- 置き場は Hook だけのスキーマ forma_auth（データの窓口 Data API に出さない。supabase/config.toml の api.schemas に入れない）。
-- アプリの置き場 app には触らない（app を使えるのは authenticated だけ、というプロダクトの壁のテストの決まりを守る。SALON の tests/rls-wall.test.ts）。
-- forma_auth を使える・関数を呼べるのは Supabase Auth（supabase_auth_admin）だけ。画面の窓口（anon・authenticated）・サーバーの鍵（service_role）・public からは使えない。
-- Hook の URI は pg-functions://<database>/<schema>/<function> でどのスキーマでも向けられる（https://supabase.com/docs/guides/auth/auth-hooks）。
-- 返す形は Supabase の決まりのとおり：通すときは空の JSON、断るときは { "error": { "http_code", "message" } }。
-- 表は読まない・書かない（定義者の権限では動かさない）。このファイルは FORMA が届けるので書き換えない
--
-- 前の版（0005_signup_domain_hook.sql。関数を app に置き、app を supabase_auth_admin に使わせていた）が当たっている DB では、
-- その関数を消し、app を使える権限を supabase_auth_admin から外す。前の版の関数が無い DB では何もしない
-- （プロダクトが自分の Hook のために supabase_auth_admin へ app を渡していても外さない。FORMA の PR-1104 低1）。
-- 前の版の Hook が入っていれば、FORMA の「今あるプロダクトに直しを出す」が新しい関数に向け直す（それまでは新しい人を作れない。外の人は作られない）

create schema if not exists forma_auth;
revoke all on schema forma_auth from public, anon, authenticated, service_role;

create or replace function forma_auth.forma_before_user_created(event jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_raw text := btrim(coalesce(event #>> '{user,email}', ''));
  v_parts text[];
begin
  -- ASCII の見える文字だけのメールを見る（ASCII でない文字は、lower で ASCII の文字に落ちる物がある：İ → i、K（ケルビン）→ k。それより前に断る）
  if v_raw !~ '^[!-~]+$' then
    return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'Sign ups are limited to the company domain.'));
  end if;
  v_parts := string_to_array(lower(v_raw), '@');
  -- @ がちょうど1つ・前が空でない・後ろが社内のドメインと同じ（下のドメイン・後ろの点も違う物として断る。ひな形の emailDomainOf と同じ見方）
  if coalesce(array_length(v_parts, 1), 0) = 2 and v_parts[1] <> '' and v_parts[2] = 'mediabirth.co.jp' then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'Sign ups are limited to the company domain.'));
end
$$;

revoke all on function forma_auth.forma_before_user_created(jsonb) from public, anon, authenticated, service_role;
grant usage on schema forma_auth to supabase_auth_admin;
grant execute on function forma_auth.forma_before_user_created(jsonb) to supabase_auth_admin;

-- 前の版の後片付け（0005 の関数が在る DB だけ。無ければ app の権限に触らない）
do $$
begin
  if pg_catalog.to_regprocedure('app.forma_before_user_created(jsonb)') is not null then
    drop function app.forma_before_user_created(jsonb);
    revoke usage on schema app from supabase_auth_admin;
  end if;
end
$$;
