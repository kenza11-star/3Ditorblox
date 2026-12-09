-- Run once in the Supabase SQL Editor for a dedicated private studio project.
begin;
create table if not exists public.studio_members(
 user_id uuid primary key references auth.users(id) on delete cascade,
 role text not null check(role in ('owner','editor','viewer'))
);
create table if not exists public.studio_projects(
 id uuid primary key default gen_random_uuid(),
 name text not null check(char_length(name) between 1 and 100),
 scene jsonb not null check(jsonb_typeof(scene)='object'),
 revision integer not null default 0 check(revision>=0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists studio_projects_updated on public.studio_projects(updated_at desc);
create table if not exists public.studio_versions(
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.studio_projects(id) on delete cascade,
 revision integer not null check(revision>=0),
 name text not null,
 label text not null check(char_length(label) between 1 and 100),
 scene jsonb not null,
 created_at timestamptz not null default now()
);
create index if not exists studio_versions_project on public.studio_versions(project_id,created_at desc);
create table if not exists public.studio_publish_history(
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.studio_projects(id),
 user_id uuid references auth.users(id) on delete set null,
 revision integer not null,
 place_id text not null,
 version_number bigint not null,
 mode text not null check(mode in ('Saved','Published')),
 created_at timestamptz not null default now()
);
alter table public.studio_members enable row level security;
alter table public.studio_projects enable row level security;
alter table public.studio_versions enable row level security;
alter table public.studio_publish_history enable row level security;
revoke all on public.studio_members,public.studio_projects,public.studio_versions,public.studio_publish_history from anon,authenticated;
grant select on public.studio_members,public.studio_projects to authenticated;
grant all on public.studio_members,public.studio_projects,public.studio_versions,public.studio_publish_history to service_role;
drop policy if exists studio_member_self on public.studio_members;
create policy studio_member_self on public.studio_members for select to authenticated using((select auth.uid())=user_id);
drop policy if exists studio_project_member_read on public.studio_projects;
create policy studio_project_member_read on public.studio_projects for select to authenticated using(exists(select 1 from public.studio_members m where m.user_id=(select auth.uid())));
-- Realtime changes are filtered by RLS. Clients must be logged-in members.
do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='studio_projects') then
 alter publication supabase_realtime add table public.studio_projects;
 end if;
end $$;
commit;

-- After creating/inviting your user in Authentication > Users, substitute its UUID:
-- insert into public.studio_members(user_id,role) values ('YOUR-AUTH-USER-UUID','owner');
-- Invite the frontend developer separately, then use their UUID and role 'editor'.
-- Disable public signups in Auth settings for this private workspace.
