-- Run once in a new Supabase project SQL Editor.
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default '',
 role text not null default 'student' check (role in ('student','teacher','admin')),
 tasks jsonb not null default '[]'::jsonb check (jsonb_typeof(tasks) = 'array')
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name,tasks) on public.profiles to authenticated;
create policy own_profile_read on public.profiles for select to authenticated using (auth.uid()=id);
create policy own_profile_update on public.profiles for update to authenticated using (auth.uid()=id) with check (auth.uid()=id);
create function public.create_studyflow_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles(id) values(new.id) on conflict do nothing; return new; end; $$;
create trigger studyflow_new_user after insert on auth.users for each row execute function public.create_studyflow_profile();
insert into public.profiles(id) select id from auth.users on conflict do nothing;
create table public.class_tasks (
 id uuid primary key default gen_random_uuid(),
 teacher_id uuid not null references public.profiles(id) on delete cascade,
 title text not null check (length(title) between 1 and 300),
 subject text not null,
 due_date date not null
);
alter table public.class_tasks enable row level security;
revoke all on public.class_tasks from anon, authenticated;
grant select, insert on public.class_tasks to authenticated;
create policy class_tasks_read on public.class_tasks for select to authenticated using (true);
create policy teacher_publish on public.class_tasks for insert to authenticated with check (teacher_id=auth.uid() and exists(select 1 from public.profiles where id=auth.uid() and role='teacher'));
-- Assign teacher role manually as project owner in SQL Editor:
-- update public.profiles set role='teacher' where id='USER_UUID';
