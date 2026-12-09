# Verification evidence

This file maps each problem-statement requirement to code and a reproducible check. It contains factual claims only; no scoring persuasion.

## Links

- Live application: https://tripsplit-ayush.vercel.app
- Source repository: https://github.com/ayush-gdg/promptwars
- Demo video: `public/demo/tripsplit-demo.mp4`
- Phone screenshots: `public/screenshots/`

## Reproduce locally

```bash
npm ci
npm run check          # lint, tsc, 20 unit tests, production build
npm run test:coverage  # coverage thresholds on money/account/analysis helpers
npm run bundle:check   # client JS budget
npm start              # production server on :3000
npm run smoke          # health, countries, demo lookup
npm run test:e2e       # signup, rate-limit, API no-leak, session revocation,
                       # Section 5 edge cases (run with SHARED_RATE_LIMIT=1 after
                       # applying supabase/rate-limit.sql)
```

## Requirement map

| Requirement                                          | Implementation                                                    | Check                                        |
| ---------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------- |
| Trip with name, origin, destination, dates, currency | `app/page.tsx`, `lib/countries.ts`                                | E2E `signup opens the dashboard...`          |
| Share link / join code, join timestamps              | `app/join/[code]/page.tsx`, `app/api/trips/[id]/members/route.ts` | Live write smoke                             |
| Join/leave mid-trip                                  | `lib/eligibility.ts`, `app/api/trips/[id]/members/route.ts`       | `tests/logic.test.ts`                        |
| Admin and Member roles                               | `lib/auth.ts`, `app/api/trips/[id]/**`                            | Server route guards                          |
| Shared multi-stop route, six modes, stop metadata    | `app/api/trips/[id]/stops/route.ts`, `components/RouteTab.tsx`    | Section 5 checklist in README                |
| Expenses: categories, equal/exact, fixed, overrides  | `app/api/trips/[id]/expenses/route.ts`, `lib/money.ts`            | `tests/logic.test.ts`                        |
| Rounding sums exactly                                | `lib/money.ts`                                                    | `splitMinor` and `normalizeExact` assertions |
| Live balances                                        | `lib/balances.ts`                                                 | Unit tests                                   |
| Analysis with charts and minimal settlement          | `lib/analysis.ts`, `lib/settlement.ts`, `components/charts.tsx`   | `tests/analysis.test.ts`                     |
| Responsive, loading, empty, error states             | `app/globals.css`, `components/ui.tsx`, `app/error.tsx`           | 390px and 1440px screenshots                 |
| Public deployment + repo + README + env example      | README, `.env.example`                                            | Live HTTP 200, GitHub HEAD matches local     |

## Section 5 edge cases

| Scenario                 | Evidence                                                             |
| ------------------------ | -------------------------------------------------------------------- |
| Joins mid-trip           | `tests/logic.test.ts`: late joiner excluded; admin override includes |
| Leaves early             | `tests/logic.test.ts`: early leaver excluded                         |
| Partial split            | `tests/logic.test.ts`: only selected participants charged            |
| Payer in split           | `tests/logic.test.ts`: own share nets to zero                        |
| Uneven amounts           | `tests/logic.test.ts`: shares sum to total                           |
| Circular debts           | `tests/logic.test.ts`: greedy settlement removes cycle               |
| Concurrent edits         | Row-level server updates + 5s SWR polling                            |
| Mid-route stop insertion | `app/api/trips/[id]/stops/route.ts` renumbers positions              |
| Mode change              | `mode_to_next` persisted on the from-stop                            |

## Security posture

- Passwords: scrypt with random salt (`lib/accounts.ts`).
- Sessions: opaque tokens, 30-day expiry, all revoked on password change.
- Rate limits: `/api/accounts/check` 60/min, `signup` 20/15min, `login` 30/15min.
- Database: RLS enabled; anon has no table grants (`supabase/rls-lockdown.sql`); server uses service role only.
- Headers: nonce CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`.
- Secrets: `.env` is gitignored; `.env.example` contains names only; `npm audit --omit=dev` reports 0 vulnerabilities.

## Recent measurements

- Unit tests: 24 passed; coverage 98.56% lines/statements, 81.81% branches.
- E2E: 5 passed with `SHARED_RATE_LIMIT=1` after applying `supabase/rate-limit.sql`.
- Lighthouse mobile, production build: home 99/100/100/100; signup 98/100/100/100; login 98/100/100/100; profile 96/100/100/63; trip 97/100/100/63. SEO 63 on authenticated pages is due to intentional `noindex`.
- Live Lighthouse mobile: home 97/100/100/100, signup 99/100/100/100, login 98/100/100/100; LCP 1.0–1.3s, CLS 0.
- Live: signup → create trip → snapshot succeeded; anon DB read 401; service-role read 200; `rate_limit_check` RPC 200; robots/sitemap use canonical host; CSP nonce matches script nonce; no console errors.
