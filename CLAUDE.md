# PickleRuns — Claude Instructions

This file governs every AI session in this repo. Read it fully before touching any file.

---

## Stack

| Layer | Tool |
|---|---|
| Framework | Next.js (App Router) |
| Language | TypeScript — strict mode |
| Database | Supabase (PostgreSQL) |
| ORM | Drizzle ORM |
| Migrations | `node-pg-migrate` — JS builder API (`db/migrations/`) |
| Auth | Supabase Auth + `@supabase/ssr` |
| Validation | Zod |
| HTTP envelope | `src/lib/api/` + `src/types/api.ts` |
| Server state | TanStack Query (`src/hooks`) |
| UI-only state | Zustand (`src/stores`) |
| Styling | Tailwind CSS |
| UI primitives | Radix UI |

---

## UI / Design Priorities

This is a **mobile-first web app**. Players use it on their phones at the court.

- **Always design for mobile first.** Tailwind: start with base (mobile) styles, add `md:`/`lg:`/`xl:`/`2xl:`/`3xl:` layers on top.
- Touch targets minimum 44px. Tap-friendly spacing.
- Navigation: phones (<768px) use the bottom nav. Tablet/desktop (>=768px) use a fixed left side rail (RunRail / AppRail; BottomNav is md:hidden). Never put both on screen at once.
- Avoid hover-only interactions — use tap/press states. Hover styles on desktop are enhancements only.
- Tablet, desktop and wide-display layouts are first-class (md 768, lg 1024, xl 1280, 2xl 1536, 3xl 1920). The phone layout (<768px) is frozen: responsive work must only ADD prefixed (md:+) classes or md+-only elements, never change unprefixed styles.

### Motion

Subtle and snappy: 120-250ms, CSS only, fast on cheap phones.

- Tokens live in `:root` (`globals.css`): `--motion-fast` 120ms, `--motion-base` 180ms, `--motion-slow` 250ms, `--motion-ease-out` `cubic-bezier(0.32,0.72,0,1)`, `--motion-ease-pop` (gentle overshoot, only for small pops). Tailwind: `duration-fast|base|slow`, `ease-out-soft`, `ease-pop`; bare `transition-*` already defaults to 120ms + ease-out.
- Utilities: `animate-page-enter` (fade + 6px slide), `animate-fade-in`, `animate-scale-in` (dialogs, menus), `animate-pop` (score numbers), `animate-row-in` (new list rows, stagger via inline `animationDelay` capped at ~6 items), `animate-slide-in-right` (drawer), plus existing `animate-fade-up` / `animate-slide-up`. `tailwindcss-animate` is registered; use `data-[state=open]:animate-in` / `data-[state=closed]:animate-out` for Radix.
- Animate only `transform` and `opacity` (plus `transition-colors` / shadow). Never width/height/top/left on lists. No global `will-change`.
- Every keyframe ends at `transform: none` (not `translateY(0)` / `scale(1)`) and is used with `animation-fill-mode: backwards`, never `both`/`forwards`. A retained transform makes the element the containing block for `position: fixed` children (modals, FAB, bars, rail).
- Never put a transform/filter/will-change on a wrapper around page content.
- `prefers-reduced-motion` is handled globally at the end of `globals.css` (near-zero durations, no delays, one iteration). Do not add per-component opt-outs.
- Page transitions: `components/ui/page-transition.tsx` wraps page content with `key={pathname}` (query-string changes and the lobby panel never replay it). It lives in `RunShell` (non-`(session)` run routes and join), `AppShellFrame` (`(protected)`), and `(session)/layout.tsx` (around the page, not the BottomNav). Rail, bottom nav and topbar sit outside it. Each page must animate exactly once: do not add another `PageTransition` inside a shell. Standalone pages (`AuthShell`, `LegalPage`, landing, host-request decision) put `animate-page-enter` / `animate-fade-in` on their root instead.
- A `position: fixed` element that is always mounted inside a page (like the queue FAB) is trapped by the wrapper while it animates, so that route fades only (`slide={false}`) or the element must be lifted out.
- Score numbers use `ScoreNumber` (`components/ui/score-number.tsx`), which pops on change and stays still on first render. Press feedback is `active:scale-[0.97]` with a transform transition; hover lifts are `md:hover:` enhancements only.

---

## Project Structure

All paths below live under `src/`. The Drizzle client and schema live under `src/db/` — **not** under `src/lib/`. `src/lib/` is for "helpers + clients + infra config" (`lib/supabase/`, `lib/api/`, `lib/env.ts`, `lib/utils.ts`, `lib/query/`); persistence gets its own top-level tree so the layout reads as "frontend in `app/`, infra in `lib/`, persistence in `db/`."

```
app/
├── page.tsx                        Landing
├── (auth)/                         Login, signup — route group (URLs: /login, /signup)
│   ├── login/
│   ├── signup/
│   └── actions.ts                  "use server" — Supabase auth SDK direct (the only exception)
├── (protected)/                    Auth-guarded — middleware redirects guests
│   ├── create-run/
│   ├── dashboard/                  Host dashboard
│   ├── history/                    All runs for the signed-in host
│   └── account/
├── runs/[code]/
│   ├── layout.tsx                  Renders RunShell (rail + content offset at md+) — no data fetch
│   ├── join/                       Guest join flow
│   ├── courts/[courtId]/assign/    Host picks the four players for a court (fill proposal + manual swap)
│   ├── (host)/results/             Post-run summary — host, no bottom nav
│   └── (session)/                  Pages with bottom nav
│       ├── layout.tsx              BottomNav wrapper
│       ├── game/                   Live game management (tap-to-score)
│       ├── queue/                  Queue view
│       ├── payment/                Court-fee confirmation (host)
│       ├── lobby/                  Courts dashboard (court cards, Next up, player status banner)
│       └── lobby/[gameId]/         Single game detail
└── api/                            All HTTP endpoints — thin: auth + Zod + delegate
    ├── auth/                       callback (PKCE) + confirm (token-hash)
    ├── feedback/                   POST visitor feedback (auth optional)
    ├── host-requests/
    ├── invites/[token]/
    ├── runs/
    │   └── [code]/
    │       ├── status/
    │       ├── stats/
    │       ├── courts/                  GET overview · POST add court
    │       │   └── [courtId]/           DELETE idle court
    │       │       └── fill-proposal/   GET proposed four players
    │       ├── games/
    │       │   └── [gameId]/            GET detail · PATCH end game
    │       │       └── score/           POST point · PATCH undo (void)
    │       └── queue/
    │           └── [entryId]/
    └── users/
        └── me/

components/
└── ui/                             Generic primitives + app-specific composed pieces
                                    rail-nav / run-rail / app-rail / run-shell / app-shell-frame — side rail shell (md+)

hooks/                              Client-side React hooks (use-*.ts)
                                    use-courts (courts overview, fill proposal, add/remove court)
                                    use-run-realtime (the only live-update hook; returns true while updates are down)
                                    use-online (navigator.onLine)
stores/                             Zustand stores — UI-only state ONLY (never API data)
                                    Naming: <thing>.store.ts
                                    feedback.store.ts (feedback dialog open flag + unsent draft)
                                    court-assignment.store.ts (draft for the court assign screen)
lib/
├── api/
│   ├── client.ts                   apiGet/apiPost/apiPatch/apiDelete — ApiResponse unwrap
│   ├── request.ts                  readJson (malformed body → 400) · isUuid (malformed id → 404)
│   └── response.ts                 apiSuccess · apiError · handleApiError
├── env.ts                          Zod-validated env vars (server only, lazy)
├── feedback-page.ts                toFeedbackPage — pure; strips run codes and query strings from a path
├── queue-pairs.ts                  pickNextGroup — pure; keeps pairs that just played together as partners
├── query/                          QueryClient setup (wired in app/layout.tsx)
├── supabase/
│   ├── client.ts                   Browser client
│   ├── server.ts                   Server client
│   └── proxy.ts                    Middleware session refresh
└── utils.ts                        Pure utility functions (cn, etc.)

services/                           Business logic + DB access (*.service.ts)
                                    run · game · queue · court (courts overview, add/remove, fill proposal) · feedback · host-request · invite · email
validators/                         Zod schemas (*.validator.ts) — input source of truth
types/
├── api.ts                          ApiResponse<T> envelope
└── db.ts                           Drizzle inferred types ($inferSelect)

db/
├── index.ts                        Drizzle client (postgres.js, pooler-safe, lazy)
└── schema/
    ├── index.ts                    Barrel: exports tables, enums, relations
    ├── enums.ts                    pgEnum definitions
    ├── users.ts                    users table
    ├── runs.ts                     runs table
    ├── courts.ts                   courts table
    ├── queue-entries.ts            queueEntries table
    ├── games.ts                    games table
    ├── game-players.ts             gamePlayers table
    ├── score-events.ts             scoreEvents table
    ├── feedback.ts                 feedback table
    └── relations.ts                ALL relations() declarations (avoids cross-table cycles)
```

---

## Data Flow — One Direction Only

```
page / client component
  │  TanStack Query hook (src/hooks/use-<thing>.ts)
  ▼
api wrapper (src/lib/api/client.ts)        ← single source of HTTP from the browser
  │  ApiResponse<T> envelope
  ▼
route handler (src/app/api/**/route.ts)   ← thin: auth + Zod + delegate, responds with apiSuccess/apiError
  │
  ▼
service (src/services/<thing>.service.ts) ← ALL business logic + DB access
  │
  ▼
db (src/db, Drizzle) / Supabase
```

**Never skip a layer.** Every layer only talks to the layer below it.

- **Client components NEVER import from `src/services`, `src/db`, or `src/lib/supabase/{client,proxy}`.** They reach the backend only through `src/hooks` → the api wrapper. No exceptions for app data.
- **Server Components NEVER import from `src/services` or `src/db`.** They reach the backend only through `fetch('/api/...')` parsed as the `ApiResponse<T>` envelope. (There is no Server-Component shortcut. The auth bootstrap is the only Supabase-SDK-direct call, in `app/(auth)/actions.ts`.)
- **Route handlers stay thin:** authenticate (`createClient()` from `src/lib/supabase/server` + `getUser()`), validate with Zod (`safeParse` — never `parse`), delegate to a service, respond with `apiSuccess` / `apiError` / `handleApiError` from `src/lib/api/response.ts`. No business logic, no DB queries, no direct Drizzle.
- **Services own ALL business logic and DB access.** They never touch `Request` / `Response` / `cookies`. They take plain typed inputs (including the authenticated `userId`) and must scope every query to the authenticated user. Validation does not live here — services trust their inputs.
- **Auth exception:** `src/app/(auth)/actions.ts` calls the Supabase SDK directly. It manages its own cookies and is the only place outside `lib/supabase/` allowed to do so. **App data never does this.**

---

## What Goes Where

### API routes (`app/api/<things>/route.ts`)
- Authenticate via `createClient()` from `src/lib/supabase/server` + `auth.getUser()`. Pass the resolved `userId` into the service.
- Validate request body and query params with Zod — `safeParse` only, never `parse`.
- Read bodies with `readJson(req)` and check path ids with `isUuid` (`src/lib/api/request.ts`), inside a `try` that ends in `handleApiError`. Never call `req.json()` directly.
- Call a service function with the validated input plus `userId`.
- Return `apiSuccess(data, status?)` on success or `apiError(code, message, status?)` / `handleApiError(err)` on failure.
- Every route returns the `ApiResponse<T>` envelope defined in `src/types/api.ts`.
- No DB queries, no Drizzle, no business logic in route handlers.

### Services (`src/services/<thing>.service.ts`)
- All DB queries live here (Drizzle only — no raw SQL unless wrapped in a migration).
- No `NextRequest`, `NextResponse`, `cookies()`, or any HTTP concept.
- No Zod — validation happens in API routes before services are called. Services trust their inputs.
- Throw typed errors (`GameNotFoundError`, `GameCompletedError`, `DuplicateScoreError`, `InvalidEntryIdsError`, `PlayerNotInGameError`, `PlayerUnavailableError`, `InvalidRosterError`, `WinnerRequiredError`, `CourtNotFoundError`, `CourtOccupiedError`, `LastCourtError`, `CourtLimitError`, `CourtHasHistoryError`, `HostAlreadyHasActiveRunError`, `RunModeNotSupportedError`, `RunCompletedError`, etc.) for cases the route should map to specific HTTP statuses. `handleApiError` does the mapping.
- Pure functions: take typed inputs, return typed outputs. Scope every query to the authenticated `userId` passed in.
- One file per resource: `run.service.ts`, `queue.service.ts`, `game.service.ts`, etc.

### API client + response helpers (`src/lib/api/`)
- `client.ts` exports `apiGet<T>` / `apiPost<T>` / `apiPatch<T>` / `apiDelete<T>`. Each calls `fetch`, unwraps the `ApiResponse<T>` envelope, and throws on `!ok` or `{ error }`. The `ApiResponse<T>` shape is the only wire contract between the route and the hook.
- `response.ts` exports `apiSuccess(data, status?)`, `apiError(code, message, status?)`, and `handleApiError(err)`. `handleApiError` maps the service error classes above to status codes + error codes; it is the single place a route catches.

### Validators (`src/validators/<thing>.validator.ts`)
- Zod is the source of truth. Export the schema and the inferred type: `export type CreateRunInput = z.infer<typeof createRunSchema>`.
- Enum values in Zod schemas must match the Drizzle enum values exactly.
- One file per resource. Use `nameText(max)` from `src/validators/text.ts` for names and nicknames. It normalizes whitespace, allows letters and common name punctuation, and screens for filler, profanity and slurs. Run titles use `titleText(max)` to allow numbers and symbols. Other free text uses `hasNoNul`.

### Hooks (`src/hooks/use-<thing>.ts`)
- Client-side only (`"use client"` context). Use TanStack Query (`useQuery` / `useMutation`) wrapping the api client from `src/lib/api/client.ts`.
- Supabase Realtime subscriptions live here, via `subscribeRunChanges` (`src/lib/supabase/run-channel.ts`). `useEffect` cleanup must call the returned unsubscribe.
- Cache key convention: `["<entity>", code, ...entityId]`. `code` is the public run identifier used in URLs.
- One file per resource. Multiple `useXxx` hooks in the same file are fine when they share types (e.g. `useRun` + `useRunMutation`).

### Zustand stores (`src/stores/<thing>.store.ts`)
- **UI-only state ONLY.** Never mirror API data into a store. The state may cross component trees, but it must not come from a route handler.
- Draft / ephemeral state (court-assignment draft, undo toasts, drag previews) belongs here.

### Rate limiting
- Policies live in `src/lib/rate-limit.ts` (`RATE_LIMITS`, Upstash sliding window). Routes call `rateLimit(req, "<policy>", { userId?, scope? })` first and return its 429 when non-null.
- It fails open: missing Upstash env vars or Redis errors/timeouts allow the request.
- Only abusable writes and public token endpoints are limited; hot reads and polls are not. Initial `GET /api/runs/[code]` lookups use the per-browser `runLookup` policy (60/minute). Refreshes supply the known run UUID and must match both UUID and code.
- Queue joins (`POST /api/runs/[code]/queue`) do not share an IP limit because many players use court Wi-Fi. Use the random HTTP-only browser cookie for both lookups and self-join spam protection (`guestJoin`, 10 attempts/minute per browser per run). Self-joins resume one active place per browser per run using an entry cookie and a browser lock across tabs. Host additions are independent. Removal releases the place.
- Feedback uses two policies: `feedback` per user or IP, and `feedbackEmail`, one global budget (`key: "global"`) for owner notifications because the mail plan's daily quota is shared with account emails. Over that budget the feedback is still saved, only the email is skipped.
- A new abusable endpoint must add a policy there.

### Server state vs client state
- API data → TanStack Query (`src/hooks`). Invalidate on Realtime events; never set `useState` to hold a server payload.
- UI-only state → Zustand (`src/stores`).
- Auth context for the current session → `useSessionUser` hook (`staleTime: 0`; it reads a cookie). Never cache it longer: the next person on the device would get the previous person's role. Login and signup clear the query cache before the action, and every sign-out goes through `signOutAndLeave` (full page load).
- Sign-in, sign-up, email-link and token-refresh calls use `createAuthClient()` / `forwardedAuth` (`src/lib/supabase/`), which forwards the visitor's address with `SUPABASE_SECRET_KEY` so Supabase limits count per visitor. That client is auth-only: never run data or storage calls with it.
- Every redirect target from user input goes through `safeNextPath` (`src/lib/safe-next.ts`). Auth errors are shown through `authErrorMessage` (`src/lib/auth-errors.ts`), never as Supabase's raw text.

### DB (`src/db/`)
- `src/db/index.ts` — Drizzle client only. `prepare: false` for Supabase pgBouncer (transaction mode). Small pool (`max: 3`, idle connections closed after 20s): one connection made every request on an instance wait for the previous one.
- `src/db/schema/index.ts` — barrel re-exporting tables, enums, and relations.
- `src/db/schema/enums.ts` — `pgEnum` definitions.
- `src/db/schema/<table>.ts` — one file per table. **No `relations()` calls in table files.**
- `src/db/schema/relations.ts` — all `relations()` declarations live here, importing from the table files. This avoids circular imports between table files that would otherwise arise when each table's `relations()` references its peers.
- `lib/db/schema.ts` is the historical single-file home. It has been split — do not reintroduce it.

### Types (`src/types/`)
- `types/api.ts` — `ApiResponse<T>` envelope. Single source of truth for the wire shape.
- `types/db.ts` — only `$inferSelect` and `$inferInsert` from Drizzle tables. No manually written interfaces that duplicate the schema.

### Lib (`src/lib/`)
- `lib/api/` — HTTP envelope (above).
- `lib/env.ts` — Zod-validated env vars. Replaces `process.env.X!` non-null assertions. Lazy, server-only.
- `lib/query/` — `QueryClient` setup. Imported by `app/layout.tsx`.
- `lib/supabase/` — browser client, server client, middleware session refresh. Used by routes, middleware, and the auth actions.
- `lib/utils.ts` — pure utility functions (`cn`, `generateRunCode`, `deriveInitials`).

### Testing
- Vitest, node environment. Tests are colocated as `*.test.ts` next to the source (`src/**/*.test.ts`); import `describe`/`it`/`expect`/`vi` from `"vitest"` (no globals).
- `npm test` runs the suite once, `npm run test:watch` watches, `npm run typecheck` runs `tsc --noEmit`.
- CI (`.github/workflows/ci.yml`) runs lint, typecheck, test and build in the `ci` job and `npm run test:db` in a separate `db` job, on every PR and on pushes to `main`.
- Unit tests never touch any database, Upstash or the network: test pure logic and mock `@/db` / `fetch` where a module imports them. `server-only` is aliased to a stub in `vitest.config.ts`, which excludes `*.db.test.ts`.
- `npm run test:db` (`vitest.db.config.ts`, files `src/**/*.db.test.ts`, helpers in `src/test/db/`) runs against a throwaway embedded Postgres (`embedded-postgres`) on 127.0.0.1 with a random port, booted once in `globalSetup` and deleted at the end. It is the only place tests may use a database, and never the shared Supabase one: the harness refuses any non-local URL or one matching `DATABASE_URL`/`DIRECT_URL`, never loads `.env`, and workers get the throwaway URL injected before `@/db` is imported.
- The test database is `db/baseline/schema.sql` plus every migration not listed in `applied-migrations.json`, applied programmatically, so a new migration is exercised automatically. `src/test/db/supabase-stub.sql` runs first and fakes only the Supabase parts: roles `anon`/`authenticated`/`service_role`, `auth.users` (id, email, raw_user_meta_data) and `auth.uid()`, default grants, the `supabase_realtime` publication, and `realtime.send`, which logs to `public.test_realtime_log` (or raises when `test.realtime_send_fails` is `on`). Regenerate the baseline (`npm run db:baseline:generate`) after migrations are applied in prod to keep the replay short.
- Each DB test file calls `resetDatabase` in `beforeEach` (truncates all public tables and `auth.users`). Build data with `src/test/db/factory.ts`; use `completeGame` to fire the rotation trigger and `asRole` to run queries as `anon`/`authenticated` for RLS checks.

### Monitoring
- `GET /api/health` is public, not rate-limited and `no-store`. It runs `checkDatabase()` (`src/services/health.service.ts`, 2s timeout) and returns 200 `{ status, db, version }` or 503 `UNHEALTHY`. Point an uptime monitor at it.
- Sentry (`@sentry/nextjs`) is optional: nothing initializes unless `NEXT_PUBLIC_SENTRY_DSN` is set. Init lives in `src/instrumentation.ts` (server/edge), `src/instrumentation-client.ts` and `src/sentry.*.config.ts`; render errors are reported from `error.tsx` and `global-error.tsx`.
- `scrubEvent` (`src/lib/sentry-scrub.ts`) must stay wired as `beforeSend`/`beforeSendTransaction` on every runtime. Never send PII (names, emails, run codes, request bodies, cookies); never enable Session Replay or `sendDefaultPii`.
- Only unexpected errors are captured: `handleApiError` calls `Sentry.captureException` in the generic 500 branch only, never for mapped service errors (4xx).
- `withSentryConfig` wraps `next.config.ts` only when `SENTRY_AUTH_TOKEN` is set (source-map upload at build; also `SENTRY_ORG`, `SENTRY_PROJECT`).

---

## Auth Model

| Role | Account | Access |
|---|---|---|
| Host | Required | Full control — create run, manage courts and queue, score |
| Player | Guest (optional) | Join queue, view live score |
| Spectator | Guest | Read-only |

- Hosts are auto-approved: `createHostRequest` / `ensureHostRequest` (`host-request.service.ts`) approve on request, the owner (`HOST_REQUEST_ADMIN_EMAIL`) gets a notification with a signed one-click revoke link (`HOST_REQUEST_DECISION_SECRET`, 7-day expiry), and a revoked (`denied`) user stays denied (`HostRequestDeniedError`, 403 `HOST_REQUEST_DENIED`). The link can only revoke; an open run keeps going, new runs are blocked by `getHostStatus` in `POST /api/runs`. Re-grant with `npm run host:approve`.
- Middleware (`src/lib/supabase/proxy.ts`) is the auth enforcement layer — redirects unauthenticated users away from `/create-run`, `/history`, `/account`.
- `(protected)/layout.tsx` renders AppShellFrame (AppRail at md+) — it must not contain auth checks.
- In API routes, authenticate with `createClient()` from `src/lib/supabase/server` + `auth.getUser()`. Pass the resolved `userId` to the service. The service scopes every query to that `userId` (or to a `runId` that the route has already resolved to be owned by `userId`).
- RLS enforces authorization at the DB level as a second line — do not re-implement access checks in services, but do pass `userId` in so the service can scope its queries.
- Every mutation goes through API routes, which write as a role that bypasses RLS. RLS has no INSERT, UPDATE or DELETE policy for clients on any table (only the storage buckets have some), so host approval, run-mode, status, court and score rules cannot be bypassed with the public key, not even by the host. Never add a client write policy.
- `GET /api/runs/[code]` and its queue are readable by anyone with the code. They never contain account ids: the UI uses the `isHost` flag (`toRunView`), and `paid` is sent to the host only.
- Account deletion (`DELETE /api/users/me`, `deleteAccount` in `profile.service.ts`) erases the host's runs in dependency order (score_events, game_players, games, queue_entries, courts, runs) under the per-run advisory locks, clears the contact email on their feedback (the message stays, unlinked), then deletes the `auth.users` row, which cascades to `public.users`. Password reset is Supabase PKCE: `requestPasswordReset` / `updatePassword` in `(auth)/actions.ts`, callback `next=/reset-password`.

---

## Schema Rules

These are non-negotiable — violations break the app silently.

- **`games.score_a` and `games.score_b` are trigger-maintained.** Never write them from application code. Only `score_events` inserts/voids affect them.
- **Queue ordering is the integer `position` column.** Lower `position` = front of queue; read order with `ORDER BY position ASC`. Never use `ORDER BY joined_at` to determine queue order. (The old `after_entry_id` linked list was dropped in migration `1781020049924`.)
- **Queue rotation is trigger-maintained.** `trg_rotate_queue_on_game_complete` (function `rotate_queue_on_game_complete`) rewrites `queue_entries.position` on every game → `completed` transition, per `runs.rotation_style`. It skips `score_only` runs and takes `pg_advisory_xact_lock(hashtext(run_id::text), 2)` — the same key `joinQueue` uses. `rotate_all` (stacking, a single list): with a winner, the two winners go just below the last waiting player who has not lost their latest game (bottom of the winners stack) and the two losers go to the very bottom; the next game is the top four. New players join at the very bottom, below the losers stack. A NULL winner sends all four to the back in old order. `winner_stays`: only the losing side goes to the back; winners keep their positions. `removed` entries never move. Never rotate the queue from application code — game completion is the only path that may reorder it.
- **A game starts when it is assigned.** There is no pending-then-start step in the flow: assigning four players to a court creates the game as `active`. Pairs that just played stay partners when drawn into the next game (partner derived from the most recent game; `pickNextGroup` in `src/lib/queue-pairs.ts`).
- **`runs.run_mode`** (`score_only` | `queue_only` | `score_and_queue`) decides behavior. `score_only` scores by side with no players and no queue: the host taps a side's panel to add a point, and a match starts with empty rosters (`score_events.queue_entry_id` is NULL for these events). `queue_only` has the queue and court rotation but no points — the host must pick the winning side when ending each match (so Stacking and Winner Stays both work). `score_and_queue` does both. Other run settings: `rotation_style` (`rotate_all` (UI label: Stacking) | `winner_stays`), `court_count`, `score_goal` (11 or 15, default 11), `win_by_two`.
- **Courts.** Each run has `court_count` rows in `courts` (unique `(run_id, number)`). `games.court_id` is NOT NULL, and the partial unique index `uq_games_court_open` allows at most one `pending`/`active` game per court. The host can add courts (max 8) and remove idle courts (courts with history cannot be removed).
- **A game's court belongs to the game's run**, enforced by the composite key `games_court_run_fkey` (`(court_id, run_id)` → `courts (id, run_id)`).
- **Ending a run ends its open games** in the same transaction (`closeRun`): winner is the leader, NULL when level or in `queue_only`. Afterwards every write is refused with `RunCompletedError` (409), via `assertRunOpen` under a lock; only marking players paid still works.
- **Lock order** for any transaction on a run: `pg_advisory_xact_lock(hashtext(run_id))`, then `games` rows (by id), then `pg_advisory_xact_lock(hashtext(run_id), 2)` for the queue. Taking them in another order can deadlock (`src/test/db/end-run.db.test.ts` proves it).
- **One open run per host.** `uq_runs_one_open_per_host` (partial unique on `host_id` where status is `lobby`/`active`); a second create surfaces as `HostAlreadyHasActiveRunError`.
- **Scoring is rally scoring.** Each tap is exactly one `score_events` row with `points = 1` for the tapped player's side; in `score_only` runs the tap is for a side (`{ team }`) and `queue_entry_id` is NULL. Undo sets `voided_at` — never delete. The client sends an `eventId` per tap, used as the row id, so a resent tap counts once. The game ends automatically at `score_goal` (and a lead of 2 when `win_by_two`). `games.winner` is `team_a` | `team_b` | NULL (no tie value). DB values stay `team_a`/`team_b`; the UI says Side A / Side B.
- **Names are required** for every player (`queue_entries.display_name` is NOT NULL). Within a run, each non-removed entry reserves its name, ignoring case, spaces and periods. Check availability under the queue lock on joins, restores and profile renames.
- **Host requests.** `host_requests.display_name` is required; `decided_at` is stamped by trigger `trg_stamp_host_request_decision` when status moves from `pending` to `approved`/`denied`. Do not set it from app code. Requests are auto-approved: insert as `pending`, then update to `approved` in the same transaction (under a per-user advisory lock, since `uq_host_requests_one_pending` stops covering a row once it is approved) so the trigger stamps `decided_at`. A revoke moves `approved` to `denied` and does not re-stamp it. Never insert an `approved` row from app code, and never create a new request for a user who has a `denied` one.
- **Never hard-delete `queue_entries` with game history.** `game_players` and `score_events` have `ON DELETE RESTRICT` on `queue_entry_id`. Always set `status = 'removed'` instead.
- **`feedback` is server-only.** RLS is on with no policies. It stores the kind, message, page, optional contact email and, when signed in, the user id. `page` goes through `toFeedbackPage` in the browser and again in the validator, because run codes are private. Never store query strings, IP addresses or user agents. The owner email is best effort, sent with `after()`.
- **`users.id` mirrors `auth.users.id`.** The row is created by trigger, not by the app. Never insert into `users` manually.
- **`session_code` is the public identifier for a run.** URLs use `[code]` not `[id]`.

---

## Migration Rules

Drizzle Kit is **not used**. Migrations are JS files managed by `node-pg-migrate`, applied directly via `DIRECT_URL`. Migrations live at `db/migrations/` (project root) — they are **not** under `src/db/`. `src/db/` is the Drizzle source-of-truth only; `db/migrations/` is the actual schema-changes-applied history.

```bash
# Any schema change (table, column, index, RLS, trigger):
# 1. Scaffold:
npm run db:migrate:create -- <description>
# 2. Edit the generated file in db/migrations/
# 3. Apply:
npm run db:migrate
# Roll back last migration:
npm run db:migrate:down
```

**Naming:** `node-pg-migrate` prefixes files with a timestamp automatically — do not rename them.

- **Never edit a migration file after it has been applied** — write a new one.
- `src/db/schema/<table>.ts` is the Drizzle ORM definition — keep it in sync with migrations manually.
- RLS policies and triggers go in migration files using `pgm.sql()`.
- `supabase/migrations/` contains legacy SQL files (already applied) — do not touch them.
- Runner script: `tools/run-pg-migrate.mjs` — loads `DIRECT_URL` from `.env`.
- Fresh (empty) databases: `npm run db:baseline:apply` then `npm run db:migrate`; the legacy chain cannot replay from scratch.
- Regenerate the baseline (`npm run db:baseline:generate`) after applying new migrations to the source-of-truth DB; applied migrations are still never edited.

---

## Zod Usage

```ts
// In API routes — always use safeParse, never parse
const result = createRunSchema.safeParse(await req.json());
if (!result.success) {
  return apiError("VALIDATION", result.error.flatten().fieldErrors.toString(), 400);
}
// result.data is now typed and safe to pass to a service
```

- One file per resource in `src/validators/<thing>.validator.ts`.
- Export both the schema and the inferred type: `export type CreateRunInput = z.infer<typeof createRunSchema>`.
- Enum values in Zod schemas must match the Drizzle enum values exactly.
- Services do not import from `validators/` — they trust their inputs.

---

## Supabase Realtime

- Realtime subscriptions belong in `src/hooks/` — never in Server Components or API routes.
- Realtime is broadcast-only. Row triggers (`trg_broadcast_*`, function `broadcast_run_change`) on `games`, `courts` and `runs` call `realtime.send` with event `changed` to the public topic `run:<run_id>` (`runs` uses its own id). The payload is only `{ table, id }` — never row data — plus `score: true` when only the score of a game changed. Hooks react by refetching through the API.
- `queue_entries` uses statement triggers (`trg_broadcast_queue_entries_insert|update|delete`, function `broadcast_queue_change`): one message per run per statement, with an `id` only when a single row changed. Write several queue rows in one statement, or each one is a message to every viewer.
- All realtime goes through `src/lib/supabase/run-channel.ts` (`subscribeRunChanges`): one ref-counted channel per run, used by `use-run-realtime`, the only live-update hook. Hooks must not call `supabase.channel` for run topics themselves. While the channel is down it sends a `resync` change every 10 to 15 seconds (random) so pages keep polling, and after 5 seconds it reports lagging, which run pages show with `RunNotice` (`components/ui/run-notice.tsx`).
- `use-run-realtime` refetches after 150 ms for the host and up to 1 s later (random) for everyone else, so a crowd does not refetch at once. A `score` change refetches only the courts and that game. Do not use `postgres_changes`: the public read policies it needed were dropped on purpose, so the anon key cannot read tables directly. Never re-add public/anon SELECT policies.
- The Supabase dashboard setting Realtime > Settings > "Allow public access to channels" must stay ON or live updates fail.
- A new table that should drive live updates needs a `broadcast_run_change` trigger in its own migration.
- `games` changes cover live scores (the trigger keeps `score_a`/`score_b` in sync); `queue_entries` changes cover live queue updates.
- Always unsubscribe on component unmount — use the `useEffect` cleanup return to call the unsubscribe from `subscribeRunChanges`.

---

## Next.js 15 — Dynamic Rendering

Next.js 15 requires explicit opt-in for any layout or page that accesses request-time data. Without it, the route throws a "blocking route" error.

**Rule: any layout or page that accesses `params`, `searchParams`, `cookies()`, or `headers()` must declare:**

```ts
export const dynamic = "force-dynamic";
```

This applies to:
- Layouts that read `params` to fetch data (e.g. `runs/[code]/layout.tsx`)
- API routes do NOT need it — they are always dynamic
- Client components (`"use client"`) do NOT need it — they run in the browser
- Pure passthrough layouts with no data access do NOT need it

Auth is enforced by middleware, not layouts. Do not add auth checks to layouts — this was the original cause of the `(protected)/layout.tsx` error.

Note: Next.js 16 replaces `middleware.ts` with `proxy.ts`. The project is on Next 15 — the rename is deferred until the Next 16 upgrade.

---

## What NOT To Do

- Do not use `drizzle-kit` — it is removed
- Do not use `supabase db push` — migrations now go through `node-pg-migrate`
- Do not write to `games.score_a` or `games.score_b` from app code
- Do not hard-delete queue entries — set `status = 'removed'`
- Do not import from `src/services`, `src/db`, or `src/lib/supabase/{client,proxy}` in `app/` pages or components — go through `src/hooks` → `src/lib/api/client.ts`
- Do not put business logic in API route handlers — put it in `src/services/<thing>.service.ts`
- Do not import Drizzle, run queries, or touch `src/db` from a route handler — delegate to a service
- Do not put `relations()` declarations in `src/db/schema/<table>.ts` — they live in `src/db/schema/relations.ts` to avoid cross-table circular imports
- Do not use `z.parse()` in API routes — always `z.safeParse()`
- Do not add Zod validation inside services — services trust their inputs
- Do not return `NextResponse.json(...)` from a route — use `apiSuccess` / `apiError` / `handleApiError`
- Do not call `fetch('/api/...')` directly from a component — use the hook, which uses the api wrapper
- Do not mirror API data into a Zustand store — use TanStack Query
- Do not use `ORDER BY joined_at` for queue ordering — the integer `position` column is the order
- Do not rotate the queue from app code — the game-completion trigger owns `queue_entries.position`
- Do not reintroduce a game clock, time limit, `run_format`, point systems (1s/2s/3s), serving team, or a `tie` winner — scoring is rally scoring, one point per tap
- Do not reintroduce the team-assignment screen or `team-draft.store.ts` — court assignment is `courts/[courtId]/assign` with `court-assignment.store.ts`
- Do not use calc(50vw - Npx), 100vw-based offsets, or hard-coded 480px for fixed elements; use var(--rail-w)
- Do not wrap page content in elements with transform/filter/will-change (they break fixed children)
- Do not add comments explaining what code does — only add comments explaining why when the reason is non-obvious
- Do not write tests that connect to the shared Supabase database; database tests (`*.db.test.ts`) may only use the throwaway database from `npm run test:db`, and unit tests stay database-free
- Do not create new files unless the task requires it (a restructuring task is the one exception)
