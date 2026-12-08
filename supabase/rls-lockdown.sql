-- Run once in the Supabase SQL Editor on the live project.
-- Closes direct anonymous reads of trip data. The app's server routes use the
-- service-role key and keep working; SWR polling remains the sync path.
-- Realtime subscriptions will no longer deliver rows, which is expected.

drop policy if exists "public read trips" on public.trips;
drop policy if exists "public read members" on public.members;
drop policy if exists "public read stops" on public.stops;
drop policy if exists "public read expenses" on public.expenses;
drop policy if exists "public read expense splits" on public.expense_splits;
drop policy if exists "public read activities" on public.activities;

revoke select on public.trips, public.members, public.stops, public.expenses,
  public.expense_splits, public.activities from anon, authenticated;

grant all on public.trips, public.members, public.stops, public.expenses,
  public.expense_splits, public.activities to service_role;

notify pgrst, 'reload schema';

-- Verification after running (both must return HTTP 403):
--   curl -H "apikey: <anon-key>" -H "Authorization: Bearer <anon-key>" \
--     "$SUPABASE_URL/rest/v1/trips?select=join_code&limit=1"
--   curl -H "apikey: <service-key>" -H "Authorization: Bearer <service-key>" \
--     "$SUPABASE_URL/rest/v1/trips?select=join_code&limit=1"   -- expect 200
