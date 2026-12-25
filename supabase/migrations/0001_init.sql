-- LifeOS initial schema. Run once in the Supabase SQL editor.
create table public.records (
  user_id    uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  id         uuid   not null,
  collection text   not null check (collection in (
    'tasks','events','transactions','budgets','savings','subscriptions',
    'goals','habits','notes','shopping','wellness','focus','inbox')),
  data       jsonb  not null check (pg_column_size(data) < 100000),
  updated_at bigint not null,
  primary key (user_id, id)
);

-- Row Level Security: every user can only ever touch their own rows.
alter table public.records enable row level security;

create policy "read own"   on public.records for select to authenticated using (user_id = auth.uid());
create policy "insert own" on public.records for insert to authenticated with check (user_id = auth.uid());
create policy "update own" on public.records for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "delete own" on public.records for delete to authenticated using (user_id = auth.uid());

revoke all on public.records from anon;
grant select, insert, update, delete on public.records to authenticated;
