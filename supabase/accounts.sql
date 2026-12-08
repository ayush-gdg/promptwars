-- Run this once in the Supabase SQL Editor after schema.sql.
-- Adds real user accounts and links existing memberships to them.

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  name text not null,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.sessions (
  token text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days')
);

alter table public.members add column if not exists user_id uuid references public.users(id);
create index if not exists members_user_idx on public.members(user_id);

-- Replace the initial foreign key with one that cascades when a user is
-- deleted. Safe to re-run: it drops any existing users FK first.
do $$
declare constraint_name text;
begin
  select conname into constraint_name
  from pg_constraint
  where conrelid = 'public.members'::regclass
    and contype = 'f'
    and confrelid = 'public.users'::regclass
  limit 1;
  if constraint_name is not null then
    execute format('alter table public.members drop constraint %I', constraint_name);
  end if;
  alter table public.members
    add constraint members_user_id_fkey
    foreign key (user_id) references public.users(id) on delete cascade;
end $$;

alter table public.users enable row level security;
alter table public.sessions enable row level security;
-- No anon policies: these tables are reachable only through server routes
-- using the service role key.

grant all on all tables in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;

-- Ask PostgREST to pick up the new tables/column immediately.
notify pgrst, 'reload schema';

-- ROLLBACK (destructive; use only when removing the account feature):
--   drop table if exists public.sessions;
--   alter table public.members drop column if exists user_id;
--   drop table if exists public.users;
-- Back up users and members first; this removes account links permanently.
