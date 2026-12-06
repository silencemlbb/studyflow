begin;
create table if not exists public.ai_messages (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check (role in ('user','assistant')),
 content text not null check (char_length(content)<=12000),
 created_at timestamptz not null default now()
);
alter table public.ai_messages enable row level security;
revoke all on public.ai_messages from anon, authenticated;
grant select on public.ai_messages to authenticated;
grant select,insert on public.ai_messages to service_role;
drop policy if exists ai_own_read on public.ai_messages;
create policy ai_own_read on public.ai_messages for select to authenticated using (auth.uid()=user_id);
create table if not exists public.ai_usage (user_id uuid not null references auth.users(id) on delete cascade, day date not null, calls integer not null default 0, primary key(user_id,day));
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon,authenticated;
create or replace function public.sf_ai_reserve(p_user uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 perform pg_catalog.pg_advisory_xact_lock(753104);
 if (select coalesce(sum(calls),0) from public.ai_usage where day=current_date)>=40 then return false; end if;
 insert into public.ai_usage(user_id,day,calls) values(p_user,current_date,1)
 on conflict(user_id,day) do update set calls=public.ai_usage.calls+1 where public.ai_usage.calls<5 returning calls into n;
 return n is not null;
end; $$;
revoke all on function public.sf_ai_reserve(uuid) from public,anon,authenticated;
grant execute on function public.sf_ai_reserve(uuid) to service_role;
commit;
