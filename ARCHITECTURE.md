# Architecture

TripSplit is a Next.js App Router application backed by Supabase Postgres. The browser talks only to Next.js route handlers; all Supabase writes and privileged reads use the server-side service-role key.

## Layers

- `app/` — pages and API route handlers.
  - `/signup`, `/login`, `/join/[code]`, `/`, `/trips/[code]`, `/profile`.
  - `/api/accounts/*` — signup, login, session restore, password change, username check.
  - `/api/trips/*` — trip CRUD, members, stops, expenses, analysis.
  - `/api/demo` — idempotent seed/reuse of the showcase trip.
  - `/api/health` — HTTP plus database dependency check.
- `components/` — Material 3 UI kit and feature tabs. `AppFrame` is not used; auth screens use `AuthScreen` with `SakuraRain`.
- `lib/` — pure logic and server utilities.
  - `money.ts`, `eligibility.ts`, `balances.ts`, `settlement.ts`, `analysis.ts` — deterministic money code.
  - `accounts.ts`, `auth.ts`, `rate-limit.ts` — sessions, authorization and throttling.
  - `client.ts` — SWR hooks, localStorage identity helpers, typed `api()`.
  - `supabase/server.ts` — service-role client.
- `supabase/` — `schema.sql`, `accounts.sql`, `rls-lockdown.sql`, `seed-demo.sql`.
- `styles/` (imported by `app/globals.css`) — tokens, base, components.

## Data flow

1. A trip mutation is sent to a route handler with a member Bearer token and, when signed in, an `X-Session-Token`.
2. The handler verifies the member, reads current state from Supabase and writes only affected rows.
3. Browsers refresh shared state with SWR polling every 5 seconds.
4. Analytics are computed server-side from expense rows and split overrides.

## Money invariants

- Amounts are integer minor units of the trip currency.
- Equal splits use largest-remainder rounding; exact splits push residuals onto the largest share.
- Eligibility is date-level with admin overrides and is computed at read time.
- Settlement uses greedy max-debtor/creditor matching.

## Security boundary

- RLS is enabled on all tables; anon has no table grants (`supabase/rls-lockdown.sql`).
- The service-role key exists only in server environment variables.
- Password hashes use scrypt with per-user salt; changing a password deletes all sessions.
- CSP uses a per-request nonce generated in `middleware.ts`.
