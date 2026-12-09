-- Run once in the Supabase SQL Editor. Shared rate limiting for server routes.
create table if not exists public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  count integer not null default 1
);

alter table public.rate_limits enable row level security;
grant all on public.rate_limits to service_role;

create or replace function public.rate_limit_check(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, retry_after integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_start timestamptz;
  v_count integer;
begin
  insert into public.rate_limits (key, window_start, count)
  values (p_key, v_now, 1)
  on conflict (key) do update
    set window_start = case
          when public.rate_limits.window_start < v_now - (p_window_seconds || ' seconds')::interval
          then v_now else public.rate_limits.window_start end,
        count = case
          when public.rate_limits.window_start < v_now - (p_window_seconds || ' seconds')::interval
          then 1 else public.rate_limits.count + 1 end
  returning window_start, count into v_start, v_count;

  if v_count <= p_limit then
    return query select true, 0;
  else
    return query select false, ceil(extract(epoch from (
      v_start + (p_window_seconds || ' seconds')::interval - v_now
    )))::integer;
  end if;
end;
$$;

notify pgrst, 'reload schema';
