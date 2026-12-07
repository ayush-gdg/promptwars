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

alter table public.users enable row level security;
alter table public.sessions enable row level security;
-- No anon policies: these tables are reachable only through server routes
-- using the service role key.

grant all on all tables in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;

-- Ask PostgREST to pick up the new tables/column immediately.
notify pgrst, 'reload schema';
