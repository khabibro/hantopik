# Decisions

Newer entries win. Change scope, stack, schema conventions, gates or the error taxonomy only by adding an entry here.

## D-001 · Stack (2026-12-06)
Monorepo: `apps/web` (Next.js App Router, TS, Tailwind, Pretendard, vitest, Playwright), `apps/api`
(Python 3.12, FastAPI, SQLAlchemy 2, Alembic, Pydantic v2, pytest), `content/`, `eval/`, `docs/`.
Postgres 16 via docker-compose. Python deps via uv, web deps via pnpm.

## D-002 · Q54 daily evaluation cap (2026-12-06)
Master plan inconsistency DV-03: AC-29 says the 3rd Q54 evaluation of the day is refused, while H.4
sets the pilot cap at 3 per day. Follow H.4: the **4th** is refused. AC-29 to be corrected in the master plan.

## D-003 · Scope note (2026-12-06) — OPEN
The business plan (v2) launches all sections (writing, listening, reading, mocks, three knowledge banks)
in Oct 2027. The build playbook's Technical MVP (P1–P2) is still writing-only, which is consistent:
the writing loop is built first and the other sections extend the same loop and bank engine.
Listening/reading/mock/bank milestones still need to be added to ROADMAP.md before P3 starts.

## D-004 · Feature flags in the database (2026-12-06)
Feature flags live in the flag table; scores_numeric seeded false in 0001.
`FLAG_SCORES_NUMERIC` is removed from `.env.example`. No flags API until `GET /me` (P1.7).

## D-005 · Web flags default (2026-12-06)
Web flags default in lib/flags.ts until GET /me (P1.7); practice_enabled=false.
Practice is hidden from the nav while the flag is off; `/practice` stays reachable and shows "Coming soon".

## D-006 · What `make test` runs (2026-12-06)
`make test` = API unit + Postgres integration (pytest) + vitest; it depends on `db-up`.
Playwright stays separate in `make e2e`. `make ci` runs both, and CI runs the same granular targets.

## D-007 · Auth in the API (2026-12-06)
Auth is implemented in the FastAPI app: no Auth.js and no managed auth provider yet, because hosting
is not chosen. Sign-in is by magic link only.
- Magic-link tokens: 32 random bytes (URL-safe), sent once by email, stored only as a SHA-256 hash.
  Valid 15 minutes, single use. At most 5 requests per email per hour (counted from `magic_link`
  rows; no Redis) → 429 `rate_limited`. The response is always 202 (no account enumeration).
  `app_user` is created on the first successful verify, never on request; `auth_sub = "email:<uuid>"`.
- Access token: JWT, HS256, 1 hour, signed with `JWT_SECRET`. `JWT_SECRET` must be ≥ 32 bytes and is
  required: the API refuses to start without it, except under `APP_ENV=test` (then a random one is
  generated per process). Claims: `sub` (user id), `typ=access`, `iss=hantopik`, `iat`, `exp`.
- Refresh token: opaque, 30 days, stored hashed, rotated on every use (same `family_id`).
  Presenting an already-rotated token revokes the whole family (reuse detection → 401 `refresh_reused`).
  Logout revokes the family. An access JWT stays valid until it expires (≤ 1 h) after logout; its
  cookie is cleared.
- The user id always comes from the token. `app/auth/deps.py`: `current_user()` and
  `require_consents(*kinds)` (403 `consent_required`, `details.missing`). `REQUIRED_FOR_WRITING =
  terms + ai_processing_overseas`; the latest row per kind counts and `granted=false` never does.
- `APP_ENV` gains `test` (local | test | staging | production).

## D-008 · Same-origin API and session cookies (2026-12-06)
The web app reaches the API through a Next.js rewrite (`/api/v1/*` → `API_INTERNAL_URL`), so cookies
are first-party. Cookies `ht_access` and `ht_refresh`: httpOnly, `SameSite=Lax`, `Secure` when
`APP_ENV != local`, `Path=/`. The API accepts `Authorization: Bearer` (wins if both are present) or the
`ht_access` cookie. State-changing requests that rely on a session cookie (including
`/auth/refresh` and `/auth/logout`) must send `X-Requested-With: hantopik`, otherwise 403 `csrf`.
`NEXT_PUBLIC_API_BASE_URL` is removed; the browser always calls relative `/api/v1/...`.

## D-009 · Dev email and outbox (2026-12-06)
`EmailSender` interface. `ConsoleEmailSender` logs the message and writes it to `dev_outbox`.
`GET /api/v1/dev/outbox?email=` returns the latest message and its link, and is mounted only when
`APP_ENV` is local or test; in staging/production the route does not exist (404). In staging/production,
until a provider is chosen (P1.5), sending fails with 503 `email_unavailable` rather than logging
sign-in links. The verify errors `link_expired` / `link_used` include `details.email` (the holder of
the link received it at that address) so the web app can prefill the resend form.

## D-010 · Web session gate and flags from GET /me (2026-12-06)
Next.js middleware guards the app shell and `/start/*`: with no session cookie it redirects to
`/signin?next=…`; otherwise it calls `GET /me` server-to-server, refreshes once on 401 (forwarding the
rotated cookies), and hands the `/me` payload to server components in a request header (`x-ht-me`,
always overwritten). The shell sends users without a profile or the required consents to onboarding
(`/start/profile` → `/start/consent`). Web flags are the DB flags from `GET /me` laid over
`DEFAULT_FLAGS` (supersedes the "until GET /me" part of D-005); `practice_enabled` is not seeded, so
Practice stays hidden. Playwright now starts the API as well (APP_ENV=test, database
`hantopik_e2e_test`), so CI's e2e job has a Postgres service and uv.

## D-011 · Where content is authored (2026-12-06) — OPEN, needs founder approval before A7
Not in force. Options: (1) YAML in git is the source of truth, admin is read/preview only; (2) admin
authoring for listening/reading items and mocks, writing content stays in git; (3) admin authoring for
everything with a nightly YAML export. Pros, cons and migration paths:
`docs/architecture/d-011-content-authoring.md`. Until decided, content is YAML in git (P2.1) and the admin
content browser (A5) is read-only.

## D-012 · Admin session isolation (2026-12-06) — PROPOSED, needs founder approval before A3
Not in force. Browsers do not scope cookies by port, so on `localhost:3000` and `localhost:3001` the
student and admin apps would share `ht_access`/`ht_refresh`. Proposal: admin cookies `ht_admin_access` /
`ht_admin_refresh`; access tokens carry `aud=web` or `aud=admin` and each app's cookie is only accepted
for its audience; staff refresh families end 8 h after sign-in. Details: `docs/architecture/security.md`.

## D-013 · Student sections and Lab milestones (2026-12-06)
Founder addendum v2.1 to the engineering prompt. Student navigation: Today (`/today`), Writing Lab
(`/writing`; `/write` redirects), Listening Lab (`/listening`), Reading Lab (`/reading`), Mock Exams
(`/mock`), Knowledge Banks (`/banks/{writing,listening,reading}`), Library, Progress; Settings in the
account menu. Practice is replaced by Listening Lab and Reading Lab: `/practice` and `practice_enabled`
are retired in L0 (supersedes the Practice parts of D-005 and D-010). New flags `listening_enabled`,
`reading_enabled`, `mock_enabled`, `banks_enabled`, each off until its milestone is Verified. Mobile bottom
bar: Today, Writing, Listening, Reading, More (Mock, Banks, Library, Progress). One item + attempt/answer
model for listening and reading; one bank engine with three views. Milestones L0–L4 inserted after A6;
Reading Lab before Listening Lab (no audio storage needed). This closes D-003's open item (listening,
reading, mock and bank milestones are now on the roadmap).

## D-014 · JS workspace, generated API types and the API client (2026-12-06)
Implements prompt section 4 (milestone A1); extends D-001.
- One pnpm workspace at the root (`apps/*` except `apps/api`, plus `packages/*`), one `pnpm-lock.yaml` at
  the root, pnpm pinned by the root `packageManager` (9.15.0). Python stays outside pnpm.
- Turborepo 2 runs the JS tasks `lint`, `typecheck`, `test` and `build`; local cache only, telemetry off
  (`TURBO_TELEMETRY_DISABLED=1`, set by the Makefile). Playwright (`make e2e`) runs directly, not through turbo.
- The Makefile stays the single entry point and keeps its target names; `lint-web`, `typecheck-web` and
  `test-web` now cover the web app and the packages it uses (`turbo --filter=hantopik-web...`). Root
  `package.json` scripts only call make targets.
- Internal packages ship TypeScript source with no build step; the consuming app compiles them
  (`transpilePackages` in Next, Vite in vitest).
- `packages/types` is generated with openapi-typescript from the spec exported under `APP_ENV=test`
  (`apps/api/scripts/export_openapi.py`, no database). `openapi.json` and `src/openapi.ts` are both
  committed. `make types-check` (CI job `types`, `make ci` stage `types`) fails when they are stale.
- `packages/api-client` is the browser client for every app: CSRF header, one single-flight refresh on
  401 (never for `/auth/*`), error-shape parsing, typed from `packages/types`. It knows no cookie names, so the
  web middleware's server-to-server `/me` + refresh with cookie forwarding (D-010) stays a plain `fetch`.

## Pending (needs the founder)
- Hosting for staging (blocks P1.5).
- Magic-link email provider (blocks sign-in in staging; P1.7 works locally and in CI via the dev outbox).
- Consent legal text, AI provider name and processing country (P0 legal slot); the consent screen
  shows DRAFT placeholders from `apps/web/lib/strings.ts` until then (version `draft-1`).
- D-011 (content authoring) and D-012 (admin session isolation), above.
- ~~MASTER_PLAN and the Build Playbook not in the repo~~: reference copies added as `docs/MASTER_PLAN.md` and
  `docs/PLAYBOOK.md` (2026-12-06). The Product Specification (samples §6.3, §7.3, §7.4) is still not in the repo.
