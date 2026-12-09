# TripSplit

A collaborative group trip planner with multi-stop routes, shared expenses and fair, minimal settlement.

Built solo for the **GDG IIT Patna × Hack2Skill** one-day hackathon.

**Live deployment:** https://tripsplit-ayush.vercel.app · **GitHub:** https://github.com/ayush-gdg/promptwars · **Verification evidence:** [EVIDENCE.md](EVIDENCE.md)

---

## 1. The brief and how this project answers it

The problem statement asks for a working web application where a group can:

1. **Plan** a trip route with multiple stops and a mode of travel between them.
2. **Collaborate**, including people who join or leave mid-trip.
3. **Track** shared expenses as the trip progresses.
4. **Settle** with a fair, automatic analysis and the minimum number of payments.

Extra points are available for useful features beyond the minimum, but they only count if they work on the deployed site and are listed here.

### Hackathon rules respected

- Solo submission; all application code was written for this event.
- Open-source libraries and boilerplate are used and declared below.
- No plagiarism; no copied project.
- No API keys or secrets are committed. `.env.example` documents the required variables; real values stay in `.env` locally and in Vercel environment variables.
- Money calculations are **deterministic code**, never LLM output. No LLM is used at all.
- External APIs are optional. The only external link is Google Maps directions, which needs no key; the app works fully without it.
- Submission deadline: **8 DEC 2026, 21:00 IST**. The live URL must remain available until then; a dead deployment is penalised.
- Evaluators may run the Section 5 hidden scenarios on the live site — each is handled explicitly below.

---

## 2. Product walkthrough

### First load, sign up and log in

On the first visit the site opens the **sign-up** screen: a Teal Ocean canvas with a single centered card — small dot-matrix mark, your name, a unique username and a password. The username is checked against the database as you type, and the server stores a salted scrypt hash — never the password itself. A single link under the form goes to **Log in**, and the login screen links back to **Sign up**. Both screens share the same layout and show the form card only; the older left-side WELCOME hero has been removed. A **Demo trip** button stays available without signing in.

After signing up or logging in, the session is restored on any device: the dashboard fetches every trip the account created or joined, along with that trip's member token. Trips created or joined while signed in are linked to the account through `members.user_id`, so clearing browser data and logging in again returns the same membership instead of creating a duplicate entry. The **Profile** icon shows the account name and cross-trip statistics.

The dashboard shows:

- **Your trips** — every trip this browser has created or joined, with a **Demo trip** action in the section heading.
- A floating Material 3 navigation pill:
  - **Home** → returns to the dashboard and shows Your trips.
  - **Plus (+)** → unrolls **Create trip** and **Join by code**.
  - **Profile** → opens `/profile`, which shows your name with an edit icon, your **@username** underneath, and your complete activity: number of trips, expenses added, admin trips, total paid and net position per currency, member-since date, and a per-trip history. A **Change password** button sits at the bottom right of the page and opens a sheet with the current password, new password and confirmation. An icon-only **Log out** button sits to the left of the theme toggle in the profile header and clears the local name and all trip credentials.
  - **Demo trip** is opened from the Your trips section heading and is not saved into the trip list.

Create trip opens as a Material 3 sheet. It asks for trip name, origin, destination, dates and a **country**, then derives the currency from the country. Join by code opens a sheet; submitting it goes to a confirmation screen showing **"Joining as X — change"** before the member is created.

### Trip details

Opening a trip shows a trip header (name, route, dates, country/currency copyable join code, member avatars, admin Close trip) and a floating Material 3 navigation pill with **Dashboard**, **Route**, **Expenses**, **Balances** and **Settle**. The four trip sections switch with one tap.

- **Route** — a transit-style diagram of stops. Add, edit, delete, reorder and insert stops in the middle; choose one of six modes for every leg (train, car/cab, bus, flight, bike, walking); record arrival/departure, stay duration and notes. A Google Maps directions link includes all stops as waypoints.
- **Expenses** — a date-grouped ledger. Quick-add records title, amount, category, date, payer, participants, Equal/Exact split and fixed/upfront costs. Admin can override any participant as included or excluded.
- **Balances** — each member's paid, consumed and net position, plus your own net statement.
- **Settle** — total and per-person spend, a category donut, a day-wise bar chart, paid-vs-consumed comparison, and the minimised settlement list. Available live as a preview and final when the trip is closed.

Changes from one member are visible to others through 5-second polling; the server is the source of truth.

---

## 3. Requirement coverage

| Brief requirement                                         | Implementation                                               |
| --------------------------------------------------------- | ------------------------------------------------------------ |
| Trip with name, origin, destination, dates, base currency | Create-trip sheet with country picker that sets the currency |
| Invite via shareable link or join code                    | Copyable code chip, `/join/[code]`, join confirmation screen |
| Join at any time, with join time recorded                 | `members.join_date` and `joined_at` set on join              |
| Mark members left/inactive from a point                   | `left_date` / `left_at`, Admin control in Members panel      |
| Two roles: Admin and Member                               | `members.role`; admin-only actions gated server-side         |
| Shared state across users                                 | Server is source of truth; SWR polling                       |
| Origin, destination, any number of stops                  | Ordered `stops` table                                        |
| Add/remove/edit/reorder, insert in middle                 | Stop CRUD with position renumbering                          |
| Mode per consecutive pair                                 | `mode_to_next` on each stop, six modes                       |
| Stop arrival/departure, stay, notes                       | Fields on `stops`                                            |
| Route shared with group                                   | All route mutations go through the server                    |
| Expense fields and categories                             | `expenses` with category enum                                |
| Equal and exact splits                                    | `split_type` + deterministic rounding                        |
| Late joiner / early leaver rule                           | Date-level eligibility + admin overrides                     |
| Fixed costs known in advance                              | `is_fixed` flag                                              |
| Rounding always sums exactly                              | Integer minor units + largest-remainder method               |
| Live balances                                             | `lib/balances.ts`                                            |
| End-of-trip analysis with charts                          | `/api/trips/[id]/analysis`, hand-drawn SVG/CSS charts        |
| Minimal settlement                                        | Greedy debtor/creditor simplification                        |
| Responsive, loading/empty/error states                    | Mobile-first M3 layout, skeletons, empty states, toasts      |

### Edge cases from Section 5

| Scenario                         | Behaviour                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------ |
| Person joins mid-trip            | Not charged for earlier expenses unless an Admin explicitly includes them      |
| Person leaves early              | Not charged for expenses after their exit date                                 |
| Partial split                    | Only selected participants are charged                                         |
| Same person pays and is in split | Their own share cancels in the net calculation                                 |
| Amounts that don't divide evenly | Largest-remainder rounding in minor units; shares always sum to the total      |
| Circular debts (A→B→C→A)         | Greedy settlement collapses them into direct payments                          |
| Two people editing at once       | Row-level server updates and polling convergence; no whole-document overwrites |
| Stop added between two stops     | Positions renumber; route order updates for everyone                           |
| Mode changed between stops       | `mode_to_next` is saved on the "from" stop and shown for that leg              |

---

## 4. Money logic

All amounts are integers in the trip currency's **minor units** (paise for INR, yen for JPY, fils for KWD). Floating point is never used for money.

- **Eligibility** (`lib/eligibility.ts`): a selected member is included when `join_date <= expense_date` and (`left_date` is null or `left_date >= expense_date`). Admin `include` / `exclude` overrides win. Computed at read time so later overrides recompute correctly.
- **Rounding** (`lib/money.ts`): equal splits floor every share, then give the leftover minor units to participants in stable id order. Exact splits take the entered amounts and push the residual onto the largest share. Both assert that shares sum exactly to the total.
- **Balances** (`lib/balances.ts`): each eligible participant is charged their share and the payer is credited the full amount. A payer's own share nets to zero.
- **Settlement** (`lib/settlement.ts`): largest debtor is matched with largest creditor repeatedly, giving at most `n−1` transfers and collapsing cycles.

`tests/logic.test.ts` covers the worked example from the brief: hotel ₹9,000, dinner ₹2,400, scooter ₹1,200, with Neha joining on Day 4 — total ₹12,600, Aman +₹4,900, Riya −₹1,700, Karan −₹2,900, Neha −₹300, settled in three payments.

---

## 5. Tech stack

- **Next.js 16** App Router, TypeScript, React 19
- **Tailwind CSS v4** with Material 3 colour roles, type scale, shapes and state layers; the supplied Teal Ocean palette, with a pale blue gradient (`#D6F3FC → #A9E4F7 → #6CBBD8`) used as the light-theme canvas on login, dashboard, trip and profile; dark theme uses pure OLED black
- **Roboto** (UI) and **Roboto Mono** (money figures), self-hosted via `next/font`
- **lucide-react** line-vector icons
- **Supabase** Postgres; server-side service-role writes, no anonymous table access (RLS lockdown)
- **SWR** for polling and refresh; **Vitest** for unit tests
- **Vercel** for deployment
- Hand-drawn SVG/CSS charts — no chart library
- No LLM anywhere in the app

---

## 6. Setup and deployment

1. `npm install`
2. `cp .env.example .env` and fill in:
   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...   # Supabase "Publishable key" (sb_publishable_...)
   SUPABASE_SERVICE_ROLE_KEY=...      # Supabase "Secret key" (sb_secret_...), server only
   ALLOWED_DEV_ORIGINS=                # optional comma-separated dev hostnames
   ```
   Older projects may show anon/service_role JWT keys (`eyJ...`); they go in the same two slots.
3. In the Supabase SQL Editor, run **`supabase/schema.sql`**. It creates tables and indexes with RLS enabled and no anonymous grants. Existing projects must also run **`supabase/rls-lockdown.sql`**.
4. **Existing projects only:** run **`supabase/accounts.sql`** in the SQL Editor to add the account tables (`users`, `sessions`) and the `members.user_id` link used for cross-device login. Fresh installs get these from `schema.sql`. Also run **`supabase/rate-limit.sql`** to enable shared throttling across serverless instances; until then the app fails open on rate limiting.
5. **One-time grant for existing tables** — still in the SQL Editor, run:
   ```sql
   grant usage on schema public to service_role;
   grant all on all tables in schema public to service_role;
   grant all on all sequences in schema public to service_role;
   alter default privileges in schema public grant all on tables to service_role;
   alter default privileges in schema public grant all on sequences to service_role;
   ```
   Without this, the server API gets `permission denied for table trips`.
6. Seed the demo trip by running `supabase/seed-demo.sql`, or open "Rajasthan Trip" in the dashboard's Your trips list, which seeds it through `POST /api/demo`.
7. `npm run dev` → `http://localhost:3000`.

**Testing from a phone on the same Wi-Fi:** use your machine's LAN address, e.g. `http://10.60.31.158:3000/?name=Phone`, not `localhost` (on a phone, localhost means the phone itself). `next.config.ts` lists `allowedDevOrigins` for private LAN ranges so Next.js dev will hydrate from another device; add your IP there if it differs. The `?name=` parameter skips the first-load name prompt on that device. 8. `npm test` runs unit tests; `npm run build` type-checks and builds. 9. Deploy to Vercel and add the same three environment variables in **Project Settings → Environment Variables**.

`Tasks.txt` tracks completed work and the remaining manual deployment steps.

---

## 7. Demo scenario (from the brief)

1. Aman creates "Rajasthan Trip" with route Delhi → Jaipur → Pushkar → Udaipur and invites Riya and Karan.
2. Modes: Delhi→Jaipur train, Jaipur→Pushkar cab, Pushkar→Udaipur bus.
3. Jaipur hotel ₹9,000 is entered as a fixed cost shared by three.
4. Riya pays ₹2,400 for dinner on Day 2, split equally among three.
5. Ajmer is added between Jaipur and Pushkar on Day 3; everyone sees the updated route.
6. Neha joins on Day 4; her join date is recorded.
7. Karan pays ₹1,200 for a scooter on Day 4, split among four — Neha is not charged for the earlier hotel or dinner.
8. The trip is closed; the app shows totals, charts and the minimised settlement.

The pre-filled demo trip follows this scenario and can be reset at any time.

---

## 8. Extra features implemented

These work on the deployed site and are listed for scoring:

1. Pre-filled, resettable Rajasthan demo trip, opened from the Demo trip action in the **Your trips** section heading.
2. Country picker that derives the currency, including zero-decimal (JPY/KRW) and three-decimal (KWD) currencies.
3. Material 3 design system with light and OLED-black dark themes and a persisted toggle.
4. Floating navigation pill on the dashboard and on trip details.
5. Hand-drawn SVG donut and CSS bar charts.
6. Google Maps directions link with all stops as waypoints — no Maps API key.
7. Activity timeline entries for key actions.
8. Settlement summary copy to clipboard and CSV export.
9. Admin include/exclude overrides on individual expense participants.
10. First-load signup/login with cross-device session restore and a join confirmation screen.
11. Profile page with editable name, @username, password change and cross-trip statistics.
12. Purposeful motion: consistent entrance transitions, theme ripple reveal and Moon↔Sun icon rotation; `prefers-reduced-motion` respected.
13. Fast demo access: the seeded trip is reused and cached locally so repeat visits skip most API calls.
14. Client-side data caching with SWR: revisiting a trip reuses cached data; live freshness comes from polling.

---

## 9. Deliverables

- [x] Working multi-user web application
- [x] Database persistence (Supabase Postgres)
- [x] Deterministic expense and settlement logic with tests
- [x] Responsive, accessible Material 3 frontend
- [x] Pre-filled demo trip
- [x] `.env.example`, README, source code
- [x] [Live public Vercel URL](https://tripsplit-ayush.vercel.app)
- [x] [GitHub repository link](https://github.com/ayush-gdg/promptwars)
- [x] Screenshots (phone PNGs in `public/screenshots/`)
- [x] Demo video (phone capture in `public/demo/`)

## 10. Lighthouse (production build, mobile emulation)

| Page            | Performance | Accessibility | Best practices | SEO | FCP  | LCP  | TBT   | CLS   |
| --------------- | ----------- | ------------- | -------------- | --- | ---- | ---- | ----- | ----- |
| `/`             | 99          | 100           | 100            | 100 | 0.8s | 0.8s | 90ms  | 0     |
| `/signup`       | 98          | 100           | 100            | 100 | 0.8s | 0.8s | 160ms | 0     |
| `/login`        | 98          | 100           | 100            | 100 | 0.8s | 0.8s | 160ms | 0     |
| `/profile`      | 96          | 100           | 100            | 63  | 0.8s | 0.8s | 200ms | 0.065 |
| `/trips/DEMO01` | 97          | 100           | 100            | 63  | 0.8s | 0.8s | 190ms | 0     |

All pages pass Google's Core Web Vitals "good" thresholds for LCP (≤2.5s) and CLS (≤0.1). The SEO score of 63 on `/profile` and trip pages is intentional: they are authenticated pages with `robots: noindex`, so they should not be indexed. Measured against `npm start` on localhost with mobile emulation; the dev server scores lower.

### Live verification

| Section 5 scenario         | Evidence                                                                |
| -------------------------- | ----------------------------------------------------------------------- |
| Person joins mid-trip      | `tests/logic.test.ts` + live join API smoke; join timestamp recorded    |
| Person leaves early        | Unit tests + dashboard removal marks `left_date`; excluded from restore |
| Partial split              | Unit tests cover selected participants only                             |
| Same payer in split        | Unit test confirms own share nets to zero                               |
| Uneven division            | Unit test confirms shares sum exactly to total                          |
| Circular debts             | Unit test confirms direct simplified payments                           |
| Concurrent edits           | Server row-level updates + SWR polling; no whole-document writes        |
| Stop inserted mid-route    | Stop CRUD renumbers positions in one request                            |
| Mode changed between stops | `mode_to_next` saved on the from-stop                                   |

Live checks on `https://tripsplit-ayush.vercel.app`: signup → create trip → snapshot succeeded; anon DB read returns 401; service-role read returns 200; CSP nonce matches script nonce; no console errors.

## 11. Screenshots

All captures are phone-sized (390×844) and were generated with `npm run screenshots`. Click any image to open the full-size PNG.

### Authentication

| Sign up                                                                                        | Log in                                                                                      |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [![Sign up](public/screenshots/01-signup-mobile.png)](public/screenshots/01-signup-mobile.png) | [![Log in](public/screenshots/02-login-mobile.png)](public/screenshots/02-login-mobile.png) |

### Dashboard

| Light theme                                                                                                  | Dark theme                                                                                                |
| ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| [![Dashboard light](public/screenshots/03-dashboard-mobile.png)](public/screenshots/03-dashboard-mobile.png) | [![Dashboard dark](public/screenshots/03b-dashboard-dark.png)](public/screenshots/03b-dashboard-dark.png) |

### Trip details

| Route                                                                                      | Expenses                                                                                            | Settlement                                                                                        |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| [![Route](public/screenshots/04-route-mobile.png)](public/screenshots/04-route-mobile.png) | [![Expenses](public/screenshots/05-expenses-mobile.png)](public/screenshots/05-expenses-mobile.png) | [![Settlement](public/screenshots/06-settle-mobile.png)](public/screenshots/06-settle-mobile.png) |

### Account

| Profile                                                                                          |
| ------------------------------------------------------------------------------------------------ |
| [![Profile](public/screenshots/07-profile-mobile.png)](public/screenshots/07-profile-mobile.png) |

Regenerate with `SMOKE_BASE_URL=http://localhost:3000 npm run screenshots`; the script creates a throwaway account and deletes it afterwards.

## 12. Demo video

A 36-second phone capture walks through the pre-filled demo trip: route with travel modes, late joiner, expenses, live balances and the final settlement.

- [Watch MP4](public/demo/tripsplit-demo.mp4)
- [Watch WebM](public/demo/tripsplit-demo.webm)

Regenerate with `SMOKE_BASE_URL=http://localhost:3000 npm run demo:video`. The script uses a throwaway account and deletes it after recording.
