-- TripSplit schema. Run this in the Supabase SQL Editor.
-- All writes happen through Next.js route handlers using the service role.
-- Anonymous clients get read-only access so Realtime subscriptions work.

create extension if not exists pgcrypto;

create table if not exists public.trips (
  id            uuid primary key default gen_random_uuid(),
  join_code     text not null unique,
  name          text not null,
  origin        text not null,
  destination   text not null,
  start_date    date not null,
  end_date      date not null,
  country_code  text not null default 'IN',
  currency_code text not null default 'INR',
  minor_digits  smallint not null default 2 check (minor_digits between 0 and 4),
  status        text not null default 'active' check (status in ('active', 'closed')),
  created_by    uuid,
  created_at    timestamptz not null default now(),
  closed_at     timestamptz
);

create table if not exists public.members (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips(id) on delete cascade,
  name       text not null,
  role       text not null default 'member' check (role in ('admin', 'member')),
  joined_at  timestamptz not null default now(),
  join_date  date not null default current_date,
  left_at    timestamptz,
  left_date  date,
  colour     text not null default '#E0462E',
  created_at timestamptz not null default now()
);

create index if not exists members_trip_idx on public.members(trip_id);

-- Tokens live in a separate table so anonymous readers can never see them.
create table if not exists public.member_tokens (
  member_id uuid primary key references public.members(id) on delete cascade,
  token     text not null unique
);

create table if not exists public.stops (
  id            uuid primary key default gen_random_uuid(),
  trip_id       uuid not null references public.trips(id) on delete cascade,
  name          text not null,
  position      integer not null,
  arrival_at    timestamptz,
  departure_at  timestamptz,
  stay_duration text,
  notes         text,
  mode_to_next  text check (mode_to_next in ('car', 'bus', 'train', 'flight', 'bike', 'walk'))
);

create index if not exists stops_trip_position_idx on public.stops(trip_id, position);

create table if not exists public.expenses (
  id           uuid primary key default gen_random_uuid(),
  trip_id      uuid not null references public.trips(id) on delete cascade,
  title        text not null,
  amount_minor bigint not null check (amount_minor >= 0),
  category     text not null default 'other'
               check (category in ('stay', 'food', 'transport', 'activities', 'shopping', 'other')),
  expense_date date not null,
  paid_by      uuid not null references public.members(id),
  split_type   text not null default 'equal' check (split_type in ('equal', 'exact')),
  is_fixed     boolean not null default false,
  created_by   uuid,
  created_at   timestamptz not null default now()
);

create index if not exists expenses_trip_date_idx on public.expenses(trip_id, expense_date);

create table if not exists public.expense_splits (
  id          uuid primary key default gen_random_uuid(),
  expense_id  uuid not null references public.expenses(id) on delete cascade,
  member_id   uuid not null references public.members(id) on delete cascade,
  exact_minor bigint,
  override    text check (override in ('include', 'exclude')),
  unique (expense_id, member_id)
);

create table if not exists public.activities (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips(id) on delete cascade,
  actor_id   uuid,
  kind       text not null,
  detail     jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists activities_trip_idx on public.activities(trip_id, created_at desc);

-- Read-only anonymous access. No INSERT/UPDATE/DELETE policies exist, so the
-- only way to mutate data is through a server route with the service role.
alter table public.trips enable row level security;
alter table public.members enable row level security;
alter table public.stops enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_splits enable row level security;
alter table public.activities enable row level security;

drop policy if exists "public read trips" on public.trips;
create policy "public read trips" on public.trips for select to anon, authenticated using (true);

drop policy if exists "public read members" on public.members;
create policy "public read members" on public.members for select to anon, authenticated using (true);

drop policy if exists "public read stops" on public.stops;
create policy "public read stops" on public.stops for select to anon, authenticated using (true);

drop policy if exists "public read expenses" on public.expenses;
create policy "public read expenses" on public.expenses for select to anon, authenticated using (true);

drop policy if exists "public read expense splits" on public.expense_splits;
create policy "public read expense splits" on public.expense_splits for select to anon, authenticated using (true);

drop policy if exists "public read activities" on public.activities;
create policy "public read activities" on public.activities for select to anon, authenticated using (true);

grant usage on schema public to anon, authenticated, service_role;

grant select on public.trips, public.members, public.stops, public.expenses,
  public.expense_splits, public.activities to anon, authenticated;

-- Some projects do not grant service_role on tables created by the SQL Editor.
-- The server API uses the secret key (service_role), so grant explicitly.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

-- Realtime: publish row changes so clients can refresh instantly (bonus).
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['trips', 'members', 'stops', 'expenses', 'expense_splits', 'activities'] loop
      begin
        execute format('alter publication supabase_realtime add table public.%I', t);
      exception
        when duplicate_object then null;
      end;
    end loop;
  end if;
end $$;

-- User accounts (same content as supabase/accounts.sql for fresh installs).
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

-- Ask PostgREST to pick up the new tables/column immediately.
notify pgrst, 'reload schema';
