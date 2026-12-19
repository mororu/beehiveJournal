# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project

**beehiveJournal** — a self-hosted PWA for a hobby beekeeper (single user, Manuel): hives,
inspections (with photos + weather), todos, honey harvests, honey sales, expenses, diary, sting log, and
statistics. Container sizes and expense categories are managed under `/settings`. Production runs at `beeard.ch` (Infomaniak VPS, Docker Compose).

**The UI is German.** All user-facing text (labels, buttons, errors, empty states, titles) must be
German. Code, comments, and commits are English.

The full rule set for AI agents lives in [`_bmad-output/project-context.md`](_bmad-output/project-context.md) —
read it before non-trivial changes. The essentials are summarised below.

## Stack

Node 26 · SvelteKit 3 + Svelte 5 (runes) · Vite 8 · TypeScript 6 strict · Drizzle ORM + better-sqlite3 · `adapter-node` ·
`vite-plugin-pwa` · jose (JWT) · argon2 · Chart.js · Open-Meteo for weather. npm is the package manager.

## Commands

```sh
npm run dev              # dev server, http://localhost:5173 (service worker disabled)
npm run build            # production build → build/
npm run preview          # needed to test PWA / service worker / offline
npm run check            # svelte-check (types)
npm run lint             # prettier --check + eslint
npm run format           # prettier --write
npm run db:generate      # generate a migration after editing schema.ts
npm run db:migrate       # apply migrations (also auto-applied on server start)
npm run db:studio        # Drizzle Studio
npm run create-user -- <user> <pass>
npm run reset-password -- <user> <newpass>
```

Local setup: `cp .env.example .env.local`, set `DATABASE_PATH` (e.g. `./data/dev.sqlite`) and
`JWT_SECRET` (≥ 32 chars: `openssl rand -base64 32`), `mkdir -p data`. Both env vars fail fast at
server start if missing or (for the secret) too short or a placeholder.

**There is no test framework.** Definition of done: `npm run build`, `npm run lint` and
`npm run check` pass, plus manual verification in the browser at a 375px mobile viewport.

## Layout

```
src/lib/server/db/schema.ts        # all tables — source of truth for types ($inferSelect/$inferInsert)
src/lib/server/db/queries/*.ts     # ALL Drizzle calls live here, one file per domain
src/lib/server/db/migrations/      # drizzle-kit output, auto-applied in db/index.ts
src/lib/server/auth.ts             # JWT + session cookie helpers (session row checked per request)
src/lib/server/password.ts         # argon2 params + password policy (no $app/* imports — used by CLI scripts)
src/lib/server/weather.ts          # Open-Meteo integration
src/lib/client/offline/            # IndexedDB outbox (raw API) + background sync
src/lib/client/utils/date.ts       # the only place for date formatting/conversion
src/lib/components/                # PascalCase Svelte components
src/routes/                        # pages (+page.server.ts form actions) and api/ (+server.ts JSON)
scripts/                           # create-user, reset-password, backup.sh
docs/runbook.md                    # deploy / update / restore procedures
```

## Rules that matter most

- **No Drizzle in routes.** Routes call helpers in `#lib/server/db/queries/*.ts`.
- **DB helpers are synchronous** (better-sqlite3). Never make them `async`.
- **Timestamps are Unix epoch _seconds_** — `Math.floor(Date.now() / 1000)`. Date-only fields
  (harvests, sales, expenses, diary) are stored as local noon of the chosen day.
- **Imports of local TS files use the `.js` extension**; use `#lib/...` for anything in `src/lib`
  (SvelteKit 3 removed `$lib`; `#lib` is declared in `package.json` `"imports"`).
- **Svelte 5 runes only** — `$props()`, `$state()`, `$derived()`, `$effect()`. No `export let`,
  `$:`, or `svelte/store` in components. Props: `let { data }: { data: PageData } = $props();`
- **Form actions only in `+page.server.ts`, JSON handlers only in `+server.ts`.** Forms use `use:enhance`.
- **Auth:** the guard is `src/hooks.server.ts`: it sets `locals.user` for every request, returns
  `401` JSON for unauthenticated `/api/...` calls and redirects everything else (pages, form
  actions) to `/login`. `src/routes/+layout.server.ts` also redirects and refreshes the rolling
  cookie. `locals.user` is safe to use in loads, actions and API handlers. New public routes must
  be added to both `isPublicPath()` in the hook and the layout's path check. Set/clear cookies only
  via `auth.ts`. Login errors never reveal which credential was wrong, and login takes the same
  time for unknown users (`verifyAgainstDummyHash`).
- **Sessions are server-side and revocable:** the JWT carries a `sid` that must match a row in the
  `sessions` table (`#lib/server/db/queries/sessions.ts`). Login creates the row, logout deletes it,
  a password change deletes all of the user's other sessions, `reset-password` deletes all of them.
  `locals.user.sessionId` identifies the current session; never send it to the client.
- **Errors in routes:** `error(status, { message })` from SvelteKit, not `throw new Error`.
- **Styling:** scoped `<style>` blocks, colours only via CSS custom properties (`--color-accent`,
  `--color-text`, …), mobile-first, `min-height: 44px` touch targets, content `max-width: 600px`.
  Tokens are defined in `src/app.html` for the light and the dark theme — add new ones to both
  (details in project-context.md). Charts get colours from `chartColors()` in `#lib/client/theme.js`.
- **Schema changes:** edit `schema.ts` → `npm run db:generate` → commit the generated SQL and
  snapshot. Migrations are append-only; no `PRAGMA`s in them.
- **Offline sync:** inspections and harvests are queued in IndexedDB and POSTed by
  `sync.ts`; server inserts dedupe on a client-generated `clientId` (UUID created once per form
  mount) with `onConflictDoNothing()`. Call `refreshAll()` after syncing.
- **nginx headers:** security headers live in `nginx/conf.d/security-headers.inc`. A `location`
  that sets its own `add_header` loses all inherited headers, so it must `include` that file again.
- **TypeScript config:** `tsconfig.json` extends `$app/tsconfig` (generated into
  `node_modules/$app/` by `svelte-kit sync`). Never point it back at `.svelte-kit/tsconfig.json`;
  that file no longer exists in a clean checkout and the Docker build fails.
- **Photos** are BLOBs in SQLite (`inspection_photos`), served by `/api/photos/[photoId]`, max 5 per
  inspection. Upload size limit is set in **two places that must change together**:
  `BODY_SIZE_LIMIT` in `docker-compose.yml` and `client_max_body_size` in `nginx/conf.d/app.conf`.
- **Keep FK behaviour:** sting incidents use `SET NULL` on hive delete (survive deletion).
- Never switch to `adapter-auto`.
- **SvelteKit 3 config lives in `vite.config.ts`** (`sveltekit({...})`); a `svelte.config.js`
  breaks the build. Use `$app/env` and `$app/state` (`$app/environment`/`$app/stores` are gone).
- **PWA:** `vite-plugin-pwa` is wrapped in `clientOnlyPWA()` with an explicit `outDir` — needed under
  Vite 8 or the service worker precaches nothing. The build log should show `precache ~98 entries`.
  `+layout.svelte` registers `/sw.js` itself (the plugin can't inject it into SvelteKit pages), so
  `workbox.skipWaiting`/`clientsClaim` must stay explicit in `vite.config.ts` or updates stall.
  Offline, only pages visited online load (last HTML snapshot from `pages-cache`). Cache names
  live in `src/lib/pwaCacheNames.ts`; private caches are cleared on logout and on `/login`.
  `static/sw-keep-assets.js` (imported into sw.js) keeps earlier builds' `/_app/immutable/` files
  for 7 days so cached pages still hydrate offline after a deploy. Logout is refused offline.

## Deployment

`docker-compose.yml` runs `app` (internal only), `nginx` (TLS, ports 80/443) and `certbot`. The DB
lives in the `app-data` volume at `/data/db.sqlite`. Update: `git pull && docker compose build app
&& docker compose up -d app`. Backups: `scripts/backup.sh` via host cron. Keep `docs/runbook.md`
current when deployment changes.

## Workflow

- Conventional commits: `feat:`, `fix:`, `chore:`, `refactor:`, `docs:` (optional scope, e.g.
  `feat(stats): …`). Releases: `chore(release): vX.Y.Z` + version bump in `package.json`.
- Features are planned with **BMAD** (`_bmad/`, do not edit). Planning docs are in
  `_bmad-output/planning-artifacts/`; each feature has a tech spec in
  `_bmad-output/implementation-artifacts/tech-spec-*.md`. BMAD agents/workflows are exposed as
  slash commands in `.claude/commands/` (e.g. `/bmad-help`, `/bmad-bmm-quick-spec`,
  `/bmad-bmm-quick-dev`).
- When a new convention emerges, update `_bmad-output/project-context.md` too.
