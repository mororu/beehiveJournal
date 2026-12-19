---
project_name: 'beehiveJournal'
user_name: 'Manuel'
date: '2026-05-14'
sections_completed: ['technology_stack', 'language_rules', 'framework_rules', 'testing_rules', 'quality_rules', 'workflow_rules', 'anti_patterns']
status: 'complete'
rule_count: 42
optimized_for_llm: true
---

# Project Context for AI Agents

_This file contains critical rules and patterns that AI agents must follow when implementing code in this project. Focus on unobvious details that agents might otherwise miss._

---

## Technology Stack & Versions

- **Node.js** 26 LTS (Docker `node:26-alpine`; minimum 22.17 via `engines`)
- **SvelteKit** 3.5.2 + **Svelte** 5.60.2 (Runes mode)
- **TypeScript** 6.0.3 — strict mode enabled (TS 7 is not yet supported by
  svelte-check / typescript-eslint)
- **Drizzle ORM** 0.45.4 + **better-sqlite3** 13.2.0 (synchronous)
- **Vite** 8.4.2 (Rolldown) + **vite-plugin-pwa** 2.0.0
- **@sveltejs/adapter-node** 6.0.7 (Node.js SSR — never adapter-auto)
- **jose** 6.3.1 (JWT HS256 signing/verification)
- **argon2** 0.45.2 (Argon2id password hashing)
- **chart.js** 4.6.3
- **workbox-window** 7.4.1
- **ESLint** 10.16.0 + **Prettier** 3.10.2 + eslint-plugin-svelte 3.24.1 +
  prettier-plugin-svelte 4
- **dotenv-cli** 11.1.0 (for local dev scripts with `.env.local`)
- **tsx** 4.23.15 (for running TypeScript scripts directly)
- **esbuild** 0.28 (compiles `scripts/create-user.ts` in the Dockerfile)
- **sharp** 0.35.6 (icon generation — dev only)
- No test framework is configured

## Critical Implementation Rules

### Language-Specific Rules

- **ESM imports always use `.js` extension** — import local `.ts` files as `.js`
  (e.g., `import { db } from '../index.js'`, never `'../index'` or `'../index.ts'`).
  Required by `"moduleResolution": "bundler"` + Node ESM output.
- **TypeScript strict mode is on** — no implicit `any`, no unchecked nulls.
  All function parameters and return types must be inferrable or explicitly typed.
- **Schema types are the source of truth** — always use Drizzle's `$inferSelect` /
  `$inferInsert` for DB row types. Never write manual interfaces for DB tables.
- **`satisfies` for insert values** — use `satisfies NewHive` (etc.) on insert
  `.values({...})` calls to catch schema mismatches at compile time (see `hives.ts`).
- **`#lib` alias** — use `#lib/...` for all imports from `src/lib/`. SvelteKit 3
  removed `$lib`; `#lib` is a Node subpath import declared in `package.json`
  `"imports"`. Never use relative paths that cross the `src/lib` boundary.
- **Error handling in API routes** — use SvelteKit's `error(statusCode, { message })`
  helper, never `throw new Error(...)` directly in route files.
- **No top-level `await` in route files** — SvelteKit server files are synchronous
  module-level; async logic lives inside `load` / `RequestHandler` functions only.

### Framework-Specific Rules

**Svelte 5 Runes (enforced for all app code):**
- **Always use Runes syntax** — `$props()`, `$state()`, `$derived()`, `$effect()`.
  `runes: true` is set in the `sveltekit()` plugin in `vite.config.ts` via `dynamicCompileOptions` for all
  non-`node_modules` files. Legacy `export let`, `$:` reactive statements, and
  `svelte/store` writables are forbidden in `.svelte` files.
- **Props declaration** — `let { data }: { data: PageData } = $props();`
  Always destructure with explicit TypeScript type annotation.

**SvelteKit Route Conventions:**
- **Strict route file separation** — form actions go in `+page.server.ts` only;
  JSON API handlers go in `+server.ts` only. Never mix them.
- **Auth guard lives in `src/hooks.server.ts`** — the `handle` hook runs before every
  load, form action and `+server.ts` handler. It verifies the session cookie, sets
  `event.locals.user`, answers unauthenticated `/api/...` requests with `401`
  `{ message }`, and redirects every other unauthenticated request to `/login`
  (this is what protects form actions — they run before any `load`, so a layout
  guard alone does not cover them). `src/routes/+layout.server.ts` additionally
  refreshes the rolling 30-day cookie on page loads. `locals.user` type is
  `SessionUser | null` (`{ userId, username, sessionId }`, from `#lib/server/auth.ts`)
  as declared in `src/app.d.ts`.
- **Sessions are server-side and revocable** — the JWT carries `sid`, the id of a row
  in the `sessions` table; `getSessionUser()` rejects the token unless that row exists
  for the same user (one indexed lookup per request). Login → `createSession()`,
  logout → `deleteSession()`, password change → `deleteUserSessions(userId, current)`,
  `scripts/reset-password.ts` → deletes all. Deleting a user cascades. Re-signing the
  cookie must keep the same `sid`. Never return `sessionId` to the client.
- **`locals.user` is reliable** in loads, actions and API handlers, because the hook
  sets it before any of them run. On every non-public route it is non-null. Use it
  instead of calling `getSessionUser()` again (that would repeat the DB lookup).
- **API handlers need no own auth check** — the hook rejects unauthenticated `/api`
  requests. Clients (e.g. the offline `sync.ts`) must treat `401` as "keep the entry
  and retry later", never as "drop it".
- **`/login` and `/logout` are public** — both `isPublicPath()` in
  `src/hooks.server.ts` and the layout server's `url.pathname` check exclude them.
  New public routes must be
  added to that check.
- **DB query helpers only in routes** — routes import from
  `#lib/server/db/queries/*.ts`. Never write Drizzle calls directly in route files.
- **`use:enhance` for forms** — all `<form method="POST">` elements use
  `use:enhance` from `$app/forms` for progressive enhancement (no full-page reload).

**Data & Timestamps:**
- **All timestamps are Unix epoch seconds** — use `Math.floor(Date.now() / 1000)`
  for `now`. DB integer columns store seconds, not milliseconds. Never store ISO
  strings or Date objects in the database.
- **Date formatting via utility** — always use `formatDate()`, `formatDateTime()`,
  `toDatetimeLocal()`, `fromDatetimeLocal()` from
  `#lib/client/utils/date.ts`. Never inline `Intl.DateTimeFormat` in components.

**DB Layer:**
- **`better-sqlite3` is synchronous by design** — all query helper functions return
  values directly (not Promises). Never add `async`/`await` to DB query functions.
  SQLite single-writer model means async provides no benefit for this single-user app.
- **WAL mode + foreign keys** — enabled at startup in `src/lib/server/db/index.ts`.
  Do not add `PRAGMA` statements to migration files.
- **Auto-migrate on startup** — `migrate()` is called in `db/index.ts`. Schema
  changes get a new migration via `npm run db:generate` (see Anti-Patterns for the
  hand-written exception).
- **Fail-fast env vars** — `DATABASE_PATH` and `JWT_SECRET` throw immediately at
  module load if unset. All new required env vars must follow this same pattern; skip
  the check when `building` (from `$app/env`), because `vite build` imports server
  modules without runtime secrets (the Dockerfile only sets `DATABASE_PATH`).

### Testing Rules

- **No test framework is currently configured** — there are no unit, integration,
  or E2E tests in this project. `test-artifacts/` exists but is empty.
- **Manual testing is the current standard** — the Definition of Done for all
  sprints required manual browser testing at 375px mobile viewport and `curl`
  verification of API endpoints.
- **Before adding a test framework** — run `/bmad-tea-testarch-framework` to
  scaffold it properly (supports Playwright and Cypress). Do not add ad-hoc test
  configs without going through that workflow.
- **`npm run build` and `npm run lint` are the CI gates** — both must pass cleanly
  before any story is considered done. These are the only automated quality checks
  currently in place.
- **PWA/service worker testing requires production build** — `npm run preview`
  (not `npm run dev`). The service worker is disabled in dev mode
  (`devOptions.enabled: false` in `vite.config.ts`).

### Code Quality & Style Rules

**Linting & Formatting:**
- **Prettier + ESLint must both pass** — run `npm run lint` (checks both).
  Fix with `npm run format` for Prettier issues, then fix ESLint manually.
- **`eslint-plugin-svelte` is active** — Svelte-specific lint rules apply.
  Do not suppress Svelte lint warnings without understanding why they fire.

**UI & CSS Conventions:**
- **German UI throughout** — all user-facing text (labels, buttons, nav items,
  empty states, error messages, page titles) must be in German. `<html lang="de">`.
- **CSS custom properties for all colours** — never hardcode hex values in
  component `<style>` blocks. All tokens are defined in `src/app.html`, twice:
  `:root` = light theme "Wabe" (warm cream), `:root[data-theme='dark']` = dark
  theme "Waldhonig" (warm brown-black). A new token must be added to both.
  Main groups:
  - surfaces/text: `--color-bg`, `--color-surface`, `--color-surface-alt`,
    `--color-hover`, `--color-input-bg`, `--color-text`, `--color-text-muted`,
    `--color-border`, `--color-border-strong`
  - accent (honey): `--color-accent`, `--color-accent-hover`, `--color-accent-ring`;
    text on an accent background uses `--color-on-accent` (dark in the dark theme)
  - status: `--color-good` / `--color-warn` / `--color-bad`, `--color-danger(-hover)`;
    text on these uses `--color-on-status`
  - message boxes: `--color-error-*`, `--color-success-*`, `--color-notice-*`
  - title bar: `--color-titlebar-bg/fg/border`; modal backdrop: `--color-overlay`
- **Light/dark theme** — the choice (Hell/Dunkel/System) is stored in
  `localStorage['theme']`; an inline script in `app.html` sets `data-theme` on
  `<html>` before first paint. Runtime helpers live in `#lib/client/theme.js`.
  Chart.js can't read CSS variables: charts take colours from `chartColors()` and
  rebuild on `onThemeChange()`. SVG fills that must follow the theme are set via
  `style:fill`, not the `fill` attribute.
- **Scoped styles** — all component CSS lives in `<style>` blocks (scoped by
  default in Svelte). No global stylesheet exists beyond `app.html` resets.
- **Font** — Inter loaded from Google Fonts in `app.html`. Already available
  globally; do not re-import it in components.
- **Mobile-first, 44px touch targets** — all interactive elements (buttons, links
  acting as buttons) must have `min-height: 44px`. Content pages use
  `max-width: 600px; margin: 0 auto`.
- **Chronological lists are grouped by year** — harvests, sales, expenses, stings and the
  diary show one collapsible `<YearGroup>` (`#lib/components/YearGroup.svelte`)
  per year: newest year first, the current year expanded (or the newest year if
  the current one has no entries yet), older years collapsed. Build the groups
  with `groupByYear()` and pick the open year with `defaultOpenYear()` from
  `#lib/client/utils/date.ts` — never compute years inline in these lists; they
  use local time. This does not apply to the statistics pages: they bucket by UTC year
  with `yearOf()` from `#lib/server/statsBuckets.ts` on purpose. The `summary` prop
  shows the count with German singular/plural (`1 Ernte` / `2 Ernten`) plus a
  total where it is useful (`· 32.5 kg`, `· 65.00 CHF`). New list pages of
  dated entries follow the same pattern.
- **Search and year groups** — while a free-text search is active, open every
  year so no match is hidden, and wrap the `{#each}` of groups in `{#key query}`
  so the groups re-open on each new search even if the user collapsed one (see
  `src/routes/diary/+page.svelte`). Filters such as the hive filter on `/stings`
  are not searches: they keep the normal grouping (the current year open,
  or the newest year if the filtered list has nothing this year; older years
  collapsed).

**Naming Conventions:**
- **Components** — PascalCase `.svelte` files in `src/lib/components/`
  (e.g., `HiveCard.svelte`, `HealthBadge.svelte`).
- **Route files** — SvelteKit conventions only (`+page.svelte`, `+page.server.ts`,
  `+server.ts`, `+layout.svelte`, `+layout.server.ts`).
- **Query files** — camelCase, domain-named: `hives.ts`, `inspections.ts`,
  `stings.ts`, `photos.ts`, `todos.ts` in `src/lib/server/db/queries/`.
- **Client utilities** — camelCase in `src/lib/client/utils/` or
  `src/lib/client/stores/` or `src/lib/client/offline/`.

**Comments:**
- Comments explain non-obvious decisions, not what the code does. Follow the
  existing JSDoc-style block comments on exported functions (`@param` / `@returns`
  only where the signature is not self-explanatory).

### Development Workflow Rules

**Local Development:**
- **`.env.local` for dev secrets** — `DATABASE_PATH` and `JWT_SECRET` go in
  `.env.local` (gitignored). All `npm run db:*` and `npm run create-user` scripts
  use `dotenv -e .env.local --` prefix. Never commit `.env.local`.
- **Dev server** — `npm run dev` (port 5173). Does not run service worker.
- **DB commands** — `npm run db:generate` (after schema changes), `npm run db:migrate`
  (apply pending migrations), `npm run db:studio` (Drizzle Studio GUI).
- **User creation** — `npm run create-user -- <username> <password>` (runs
  `scripts/create-user.ts` via tsx). Refuses to overwrite an existing user.
- **Password reset** — `npm run reset-password -- <username> <newpassword>` for the
  locked-out case; requires the user to already exist. Logged-in users can change
  their password at `/settings` instead. Argon2 parameters and the password policy
  live in `src/lib/server/password.ts` — never call `argon2` directly, and never
  import `$app/*` into that module so CLI scripts can keep using it.

**Git Conventions (from commit history):**
- **Conventional commits** — `feat:`, `fix:`, `chore:`, `refactor:` prefixes.
  Sprint-level commits use `feat(sprint-N):` format.
- **WIP commits are acceptable** — `wip: story X.Y partial` for in-progress work.

**Production:**
- **`docker compose up -d`** on the Infomaniak VPS (`beeard.ch`).
- **Single compose file** — `docker-compose.yml` is the production configuration
  (app + nginx + certbot). There is no separate dev compose file; local development
  uses `npm run dev`.
- **Nginx + Certbot** — TLS termination at Nginx; app container is never
  publicly exposed (no published ports on the `app` service).
- **Backups** — `scripts/backup.sh` runs via cron on the VPS host at 02:00 daily.
  Uses SQLite `.backup` command (WAL-safe). Keeps 30 days of backups.
- **Body size limit** — set via `BODY_SIZE_LIMIT` environment variable in
  `docker-compose.yml` (runtime config, not build config) **and**
  `client_max_body_size` in `nginx/conf.d/app.conf`. Both are currently 60 MB to
  accommodate inspection photo uploads (5 photos x 10 MB + multipart overhead).
  **Change them together** — nginx must never accept a body larger than the app
  will, and raising only one silently breaks multi-photo uploads with a 413.
- **Runbook** — `docs/runbook.md` covers full deploy, update, and recovery
  procedures. Update it when deployment procedures change.

### Critical Don't-Miss Rules

**Anti-Patterns to Avoid:**
- **Never write Drizzle calls in route files** — always go through
  `#lib/server/db/queries/*.ts`. This is the single most important architecture rule.
- **Never use `async`/`await` on DB query functions** — `better-sqlite3` is
  synchronous. Adding async wrappers breaks nothing silently but is wrong and
  misleading.
- **Never use Svelte legacy syntax** — no `export let`, no `$:`, no
  `writable()`/`readable()` from `svelte/store` in `.svelte` files. Runes only.
- **Never use `adapter-auto`** — `adapter-node` is set explicitly. Do not change it.
- **No `svelte.config.js`** — SvelteKit 3 reads its config (adapter, preprocess,
  compiler options) from the `sveltekit({...})` plugin in `vite.config.ts` and
  fails the build if a `svelte.config.js` exists.
- **SvelteKit 3 module names** — `$app/env` (not `$app/environment`),
  `$app/state` (not `$app/stores`); `goto()` takes `replace` / `reset: false`
  (not `replaceState` / `keepFocus` / `noScroll`).
- **PWA plugin is client-only** — `vite.config.ts` wraps `VitePWA` in
  `clientOnlyPWA()` and sets `outDir: '.svelte-kit/output/client'`. Without both,
  Vite 8's multi-environment build emits an empty service worker. After touching
  the PWA config, check the build log says `precache ~98 entries`, not `0`.
- **The service worker is registered by the root layout** — vite-plugin-pwa can
  only inject `registerSW.js` via `transformIndexHtml`, which SvelteKit never
  runs, so `injectRegister: false` is set and `src/routes/+layout.svelte` calls
  `navigator.serviceWorker.register('/sw.js')` (skipped in dev). Don't remove it.
  Because the plugin's own registration script isn't used, it no longer enables
  automatic activation: `workbox.skipWaiting` and `clientsClaim` are set explicitly
  in `vite.config.ts`. Without them a new deploy's worker waits until every tab and
  the installed app are closed.
- **Earlier builds' app files are kept for 7 days** — activating a new worker
  removes the previous build's hashed `/_app/immutable/` files from the precache,
  but `pages-cache` HTML (up to 7 days old) and open tabs still reference them.
  `static/sw-keep-assets.js` (loaded via `workbox.importScripts`) copies the
  precached files into `app-assets-kept` on every install, and a CacheFirst rule
  serves them once they've left the precache. Its 7 days and cache name must match
  the `pages-cache` `maxAgeSeconds` and `APP_ASSETS_CACHE`. It is a plain script
  (no build step); nginx sends it with `must-revalidate` like `sw.js`.
- **What works offline** — pages are server-rendered, so there is no static HTML
  shell and `navigateFallback` stays `null`. The `pages-cache` runtime rule
  (NetworkFirst, 5s timeout, 30 entries, 7 days) keeps the last HTML of each page
  visited online; an offline reload shows that snapshot (data as of the last
  online visit) and hydrates from the precached JS. A page never opened online
  fails offline with the browser's error page. To record an inspection offline,
  open the hive's `/hives/[id]/inspect` page once while online. Tapping in-app links
  offline works too: when a client-side navigation can't fetch `__data.json`,
  SvelteKit falls back to a full page load (because the root layout has a server
  `load`), which the worker answers from `pages-cache`. Keep the root server load.
  To test across a deploy, build twice with a changed page and clear the browser's
  HTTP cache before going offline, or it hides missing files.
- **Private caches are cleared on logout** — `pages-cache` and `api-hives-cache`
  hold the user's data. Their names live in `src/lib/pwaCacheNames.ts` (shared with
  `vite.config.ts`); `clearPrivateCaches()` from `#lib/client/offline/caches.ts`
  deletes them before the logout request and whenever `/login` loads (covers
  sessions revoked from another device). Logout needs the server: offline it is
  refused with a message (caches kept), and a failed request says the user is
  still logged in (`handleLogout` in `+layout.svelte`). It keeps the precache and the IndexedDB
  outbox — unsynced entries must never be lost. A new runtime cache holding user
  data must be added to `PRIVATE_CACHES`.
- **`src/routes/+error.svelte`** is the German error page (404, server errors). It
  never reloads automatically, because after a failed form submission that would
  discard the user's input. It is also what a form submission that fails offline
  shows, so its offline text says the change wasn't saved.
- **Never hardcode color values** — use CSS custom properties (see Style Rules).
- **Never store millisecond timestamps** — all DB timestamps are Unix epoch
  *seconds*. Using `Date.now()` without `Math.floor(/ 1000)` is a silent bug.
- **Generate migrations, don't hand-write them** — always use `npm run db:generate`
  after modifying `schema.ts`. Migrations are append-only: never edit one that has
  been applied anywhere. Exception: `0002`–`0004` were hand-written (no snapshot in
  `migrations/meta/`). If drizzle-kit genuinely can't express a change, a
  hand-written migration also needs its entry in `meta/_journal.json`, and
  `schema.ts` must still match the result so the next generated snapshot is correct.

**Photos & File Storage:**
- **Photos are BLOBs in SQLite** — `inspection_photos.data` is a raw buffer.
  Served via `/api/photos/[photoId]` with the stored `mimeType`. No filesystem
  paths, no S3, no static folder. Max 5 photos per inspection (enforced at app layer).

**Offline / PWA:**
- **IndexedDB uses raw browser API** — no `idb` library. Follow the pattern in
  `src/lib/client/offline/db.ts` (Promise-wrapped callbacks, `db.close()` in
  `oncomplete`).
- **Offline queue covers inspections and honey harvests only** — these two have
  IndexedDB outbox stores in `src/lib/client/offline/db.ts` and are replayed by
  `sync.ts`. Everything else (stings, sales, expenses, diary, todos, hives) needs a connection.
- **`clientId` deduplication** — `inspections`, `sting_incidents` and
  `honey_harvests` have a `UNIQUE INDEX` on `client_id`. Server insert uses
  `.onConflictDoNothing()`. Client generates `crypto.randomUUID()` once on form
  mount (not on every submit). For stings this only guards against double
  submits — there is no offline queue for them.
- **`refreshAll()` after sync** — after offline entries sync, call
  `refreshAll()` from `$app/navigation` to refresh SvelteKit page data
  (`invalidateAll()` is deprecated in SvelteKit 3).

**Security:**
- **Auth cookie is `httpOnly`, `sameSite: lax`, `secure: !dev`** — never set the
  session cookie directly in page files. Always use `setSessionCookie()` /
  `clearSessionCookie()` from `#lib/server/auth.ts`.
- **Never reveal which credential is wrong** — login errors must always say
  "Ungültiger Benutzername oder Passwort" (not "user not found" vs "wrong password"), and an
  unknown username must cost the same time as a wrong password: call
  `verifyAgainstDummyHash()` when the user does not exist.
- **JWT secret must be strong** — `getJwtSecret()` throws if `JWT_SECRET` is unset,
  shorter than 32 characters or a known placeholder; it runs at server start. Never
  add a fallback default value.
- **nginx security headers** live in `nginx/conf.d/security-headers.inc` (not `.conf`,
  so it is not loaded at http level). Any `location` with its own `add_header` must
  `include` it again — nginx drops inherited `add_header`s in such a location.
- **`.dockerignore` keeps secrets out of the image build** — `.env*`, `data/`,
  `*.sqlite*` and `.git` must stay excluded; the Dockerfile uses `COPY . .`.
- **`tsconfig.json` extends `$app/tsconfig`** — SvelteKit 3 generates it in
  `node_modules/$app/`. `.svelte-kit/tsconfig.json` no longer exists in a clean
  checkout; pointing at it breaks the Docker build.

**Edge Cases:**
- **Used expense categories cannot be deleted** — `expenses.category_id` is `RESTRICT`;
  `/settings/categories` refuses with a message. Renaming applies to existing expenses.
- **Hive number uniqueness is among active hives only** — archived hives may
  share a number with an active hive. The uniqueness check uses
  `activeHiveWithNumberExists()` which filters by `is_active = true`.
- **Sting incidents survive hive deletion** — `hive_id` is `SET NULL` on hive
  delete (not cascade). Do not change this FK behaviour.
- **`clientId` on sting incidents** — same dedup pattern as inspections
  (`UNIQUE INDEX` on `client_id`), but stings are not queued offline. Adding
  offline support would mean a new outbox store in `db.ts` and a loop in `sync.ts`.

---

## Usage Guidelines

**For AI Agents:**
- Read this file before implementing any code in this project
- Follow ALL rules exactly as documented — they reflect real decisions made during development
- When in doubt, prefer the more restrictive option
- Update this file if new patterns emerge during implementation

**For Manuel:**
- Update when the technology stack changes (e.g., Svelte or Drizzle upgrades)
- Add new patterns here as they are established during extension work
- Review after each major feature sprint for outdated rules

_Last Updated: 2026-12-11_
