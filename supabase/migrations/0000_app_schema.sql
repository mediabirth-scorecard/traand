-- TRAAND 0000：アプリの置き場（FORMA のひな形）。表は app スキーマに置き、データの窓口（Data API）には出さない
create schema if not exists app;
grant usage on schema app to authenticated;

create or replace function app.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
