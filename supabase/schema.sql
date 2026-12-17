-- My就活：Supabase の SQL Editor に全部貼って、1回実行します。もう一度実行しても壊れません。

-- My Mode シリーズで共通に使う、ひとりごとの色の設定
create table if not exists public.mymode_profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  theme jsonb not null default '{}'::jsonb check (octet_length(theme::text) < 2000),
  updated_at bigint not null default 0
);

-- My就活の求人。1行が1件
create table if not exists public.shukatsu_jobs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  data jsonb not null default '{}'::jsonb check (octet_length(data::text) < 60000),
  updated_at bigint not null,
  deleted boolean not null default false,
  primary key (user_id, id)
);

-- My就活の設定（業界と職種の候補）
create table if not exists public.shukatsu_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  lists jsonb not null default '{}'::jsonb check (octet_length(lists::text) < 60000),
  updated_at bigint not null default 0
);

-- 本人の行だけを読み書きできる
alter table public.mymode_profiles enable row level security;
alter table public.shukatsu_jobs enable row level security;
alter table public.shukatsu_settings enable row level security;

drop policy if exists "own profile" on public.mymode_profiles;
create policy "own profile" on public.mymode_profiles for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "own jobs" on public.shukatsu_jobs;
create policy "own jobs" on public.shukatsu_jobs for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "own settings" on public.shukatsu_settings;
create policy "own settings" on public.shukatsu_settings for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.mymode_profiles, public.shukatsu_jobs, public.shukatsu_settings from anon;
grant select, insert, update, delete on public.mymode_profiles, public.shukatsu_jobs, public.shukatsu_settings to authenticated;

-- しばらくオフラインだった端末の古い内容で、新しい内容を上書きしない
create or replace function public.mymode_keep_newest() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.updated_at < old.updated_at then return null; end if;
  return new;
end $$;
drop trigger if exists keep_newest on public.mymode_profiles;
create trigger keep_newest before update on public.mymode_profiles for each row execute function public.mymode_keep_newest();
drop trigger if exists keep_newest on public.shukatsu_jobs;
create trigger keep_newest before update on public.shukatsu_jobs for each row execute function public.mymode_keep_newest();
drop trigger if exists keep_newest on public.shukatsu_settings;
create trigger keep_newest before update on public.shukatsu_settings for each row execute function public.mymode_keep_newest();

-- アカウントと全データを、本人が自分で消せるようにする
create or replace function public.delete_my_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
