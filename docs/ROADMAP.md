# Roadmap

The full 51-milestone roadmap, release gates and tracker live in the **HanTopik Build Playbook**
(section 3). This file mirrors the Technical MVP part and the build status.

Statuses: Not started · Ready · In progress · In review · Verified · Blocked · Dropped

| ID | Milestone | Needs | Status |
|---|---|---|---|
| P1.1 | Repo scaffold | — | Verified |
| P1.2 | API skeleton, DB, migration 0001 | P1.1 | Verified |
| P1.3 | Web skeleton, tokens, 5-destination shell | P1.1 | Verified |
| P1.4 | CI (GitHub Actions) | P1.2, P1.3 | Verified |
| P1.5 | Staging deploy + Sentry | P1.4, P0.1 | Blocked (hosts not chosen) |
| P1.6 | Landing + waitlist | P1.5 | Not started |
| P1.7 | Auth, profile, consent, shell | P1.4 | Verified (local) |
| P2.1 | Content pipeline (minimal) | P1.2 | Not started |
| P2.2 | Rule engine core | P1.2 | Not started |
| P2.3 | Q54 workspace + submission + worker | P1.7, P2.1, P2.2 | Not started |
| P2.4 | AI evaluation v0 | P2.3 | Not started |
| P2.5 | Feedback + linked lesson + mandatory rewrite | P2.4 | Not started |
| P2.6 | Transfer test, learning state, minimal Today/Progress | P2.5 | Not started |
| P2.7 | Q53 slice (chart, figures, number check) | P2.6 | Not started |

### Admin, platform and Lab milestones (Master Engineering Prompt v2 + addendum v2.1, D-013)

Interleaved with P2.x; the writing loop stays on the critical path. Build order:
A0 → A1 → P2.1 → P2.2 → A2 → A3 → A4 → P2.3–P2.4 → A5 → P2.5–P2.7 → A6 → L0 → L1 → L2 → A8 → L3 → A9 → L4 → A7 → A10.

| ID | Milestone | Needs | Status |
|---|---|---|---|
| A0 | Audit + architecture docs (no code) | P1.7 | Verified |
| A1 | Monorepo foundation (pnpm workspace, turbo, packages/tsconfig, eslint-config, types from OpenAPI with staleness check, api-client; web switched, no behaviour change) | A0 | Verified |
| A2 | RBAC + audit + suspension (migration 0003; identity module move first) | A1, P1.7 | Not started |
| A3 | Admin app shell (:3001, staff-only login, Overview with real metrics) | A2, D-012 | Not started |
| A4 | Admin users module (list/detail, suspend, role change, audited) | A3 | Not started |
| A5 | Admin content browser, Stage A (read-only, versions/diff, identical preview) | A3, P2.1 | Not started |
| A6 | Reviews + AI ops (review labels to eval/, ai_call_log viewer, budget pause) | A3, P2.4 | Not started |
| L0 | Lab navigation: all sections in the shell, each flagged; `/write` → `/writing`; mobile bar with More; axe clean at 360/1280 | A1 | Not started |
| L1 | Reading Lab v0: shared item + attempt model, full loop incl. evidence highlight and trap analysis, 10 draft original items from content YAML, e2e | L0, P2.1 | Not started |
| L2 | Knowledge Banks engine: one engine, Writing bank from resolved writing issues, Reading bank from L1, spaced review back from exam_date, due reviews on Today | L1, P2.5, P2.6 | Not started |
| A8 | Media storage + listening admin: local disk first, S3-compatible after the hosting decision; upload validation tests | A3 (S3 part: storage decision, P1.5) | Not started (S3 part blocked) |
| L3 | Listening Lab v0: same attempt model + audio player and transcript evidence, Listening bank, 10 draft original items with original audio, e2e | L2, A8 | Not started |
| A9 | Question bank + mock builder (admin): the L1 item model, bulk import/export, frozen mock snapshots, per-item stats | A5, L1, A8 | Not started |
| L4 | Mock Exams (student): PBT timing (L 60 min/50 Q → W 50 min/4 Q; R 70 min/50 Q), autosave, objective L/R scoring, writing labelled as an estimate, results feed banks and Progress | A9, L3, P2.4 | Not started |
| A7 | Content authoring, Stage B | A5, **D-011 approved** | Blocked (D-011) |
| A10 | Analytics (date-filtered, real queries, fixture-tested charts) | A3, P2.x and L data | Not started |

A milestone is **Verified** only when its acceptance criteria were run and the evidence is recorded below.

## Evidence log

### P1.1 — Repo scaffold
AC: a fresh clone reaches `make dev` with API `/health` = 200 and the web home page in under 5 min; `make test` runs.
- Written 2026-12-06 in a sandbox without package-registry access; `make dev` / `make test` were not run there.
- **Verified 2026-12-06** on macOS 27.2.1 (Apple Silicon), from a fresh clone + the P1.1 bundle.
  Tools: git 2.53.0, Docker 29.9.3 / Compose v5.7.0, uv 0.13.13 (CPython 3.12.14), Node 22.23.1,
  pnpm 9.15.0 (selected from `packageManager`; global pnpm is 12.4.2), GNU Make 3.81, /bin/bash 3.2.57.
  - `make dev` (cold: empty venv, no node_modules, Postgres image pulled): API `/api/v1/health` = 200
    `{"status":"ok","version":"0.1.0"}` and web `:3000` = 200 containing "HanTopik" after **25 s**.
  - `make test`: pytest 2 passed; vitest 1 passed. `make lint`: ruff + eslint clean.
    `make typecheck`: mypy strict + tsc clean. `make content-check`: 0 files, 0 errors.
  - Fixes made during verification:
    1. `scripts/dev.sh`: replaced `wait -n` (needs bash ≥ 4.3; macOS ships 3.2) with a bash-3.2-safe
       loop that exits once either process stops. No other bash-4 features in the scripts.
    2. `apps/api/app/main.py`: the error handler was registered for `fastapi.HTTPException`, so 404s
       from unmatched routes (raised as `starlette.exceptions.HTTPException`) bypassed it and returned
       `{"detail": "Not Found"}`. Registered it on the Starlette class instead; `test_unknown_route_uses_error_shape` now passes.
  - Committed the generated `apps/api/uv.lock` and `apps/web/pnpm-lock.yaml`.

### P1.2 — API skeleton, DB, migration 0001
AC1: `alembic upgrade head` and `alembic downgrade base` both work (and upgrade again after a downgrade).
AC2: a health integration test passes against the real Postgres from docker-compose.
- **Verified 2026-12-06** on macOS 27.2.1, Postgres 16 (docker-compose), SQLAlchemy 2.1.10, Alembic 1.20.1,
  psycopg 3.3.9, pydantic-settings 2.16.4.
  - AC1 on the dev DB: `make migrate-down` (0001 → base), `make migrate` (base → 0001), all exit 0;
    `alembic current` = `0001 (head)`; `alembic check` = "No new upgrade operations detected".
    `\d` of app_user / event / flag matches MASTER_PLAN J.1 (named `ck_app_user_role`,
    `ix_event_name_created_at`); `flag` holds `scores_numeric = false`; `citext` survives downgrade.
  - AC2: `make test` exit 0 — pytest 8 passed (6 `integration` against `hantopik_test`, 2 unit), vitest 1 passed.
    Integration: upgrade → `/health` 200 `db: ok` → downgrade base (tables gone, citext kept) → upgrade;
    `alembic check` clean (types + server defaults compared; confirmed it fails on a deliberate
    nullable or default change); flag seeded false; role check rejects `superuser`; role defaults to
    `learner`; citext email; deleting an app_user sets `event.user_id` to null.
  - `make lint` exit 0 (ruff, eslint) · `make typecheck` exit 0 (mypy strict, 14 files; tsc) · `make content-check` exit 0.
  - `make dev` (runs `migrate` after `db-up`): `/api/v1/health` 200 `{"status":"ok","version":"0.1.0","db":"ok"}`,
    web 200 with "HanTopik". `docker stop hantopik-db` → 503
    `{"error":{"code":"db_unavailable","message":"Database is unavailable"}}` in 4 ms; after `docker start`
    the API returned 200 again without a restart. Against an unroutable host the 503 came after 2.0 s (connect timeout).
  - Notes: tests force `DATABASE_URL` to `TEST_DATABASE_URL` before the app is imported and refuse any
    database name not ending in `_test`; if `TEST_DATABASE_URL` is unset (older local `.env`), it defaults
    to `hantopik_test`. ruff isort: `alembic` declared third-party (the migrations folder shares the name).

### P1.3 — Web skeleton, tokens, 5-destination shell
AC1: renders correctly at 360, 768 and 1280 px wide. AC2: axe finds no serious or critical issues on the shell.
- **Verified 2026-12-06** on macOS 27.2.1, Next 15.5.29, Tailwind 4.3.5, Playwright 1.65.2 (Chromium 159),
  @axe-core/playwright 4.14.1, pretendard 1.3.9 (OFL-1.1).
  - `make lint` exit 0 · `make typecheck` exit 0 · `make test` exit 0 (pytest 8 passed; vitest 6 passed:
    getNavItems default/flag-on, nav renders 4 links + one `aria-current`, 5 links with the flag, isActive, home).
  - `make e2e` exit 0 — **30 passed** against `next build` + `next start`:
    - AC1: /today /write /library /progress × 360/768/1280 (12 tests): h1 visible; nav visible with 4 links and
      exactly one `aria-current="page"`; no horizontal scroll; layout asserted per width (360: bottom bar,
      full width, every target ≥ 44×44 px; 768: left rail, icon only; 1280: rail with labels, content
      max-width ≤ 768 px and centred). Screenshots saved to `apps/web/e2e/screenshots/` (gitignored) and reviewed.
    - AC2 (axe, all rules): /today /write /library /progress /practice and / at 360 and 1280 (12 tests):
      **0 violations of any impact**, 0 incomplete; 32 rules passed on each shell page, 27 on /.
    - Keyboard at 360/768/1280: Tab → "Skip to content" (visible, 2 px focus ring) → Today → Write → Library →
      Progress, each with the focus ring; Enter on the skip link focuses `main#content`.
    - /practice: hidden from the nav, reachable, shows "Coming soon". `/` is outside the shell and links to /today.
    - Font: Pretendard loaded from a self-hosted woff2, no non-localhost requests; body 16 px, line-height 27.2 px (1.7),
      `word-break: keep-all`.
  - Tokens: every text/background pair checked for WCAG AA (lowest: success/warning text on bg 4.81:1; focus ring
    ≥ 5.6:1). Tailwind's default palette is removed, so only tokens are usable; no raw hex in components.
  - No fixes were needed after the first run.

### P1.4 — CI (GitHub Actions)
AC1: a deliberate type error fails CI. AC2: a clean branch passes.
- **Verified (local) 2026-12-06** on macOS 27.2.1, on branch `m/p1.4-ci`. Workflow `.github/workflows/ci.yml`
  (jobs api / web / content / e2e) runs the same granular make targets as `make ci` (`scripts/ci.sh`).
  The YAML was parsed and checked locally (PyYAML in a throwaway uv env): triggers, `permissions: contents: read`,
  concurrency, a timeout on every job, actions pinned to majors, no secrets, every `make` target exists.
  `uv sync --locked` and `pnpm install --frozen-lockfile` both succeed with the committed lockfiles.
  - AC2: `make ci` exit 0 — db-up PASS 0 s · lint PASS 2 s · typecheck PASS 2 s · test PASS 4 s
    (pytest 8, vitest 6) · content-check PASS 0 s · e2e PASS 19 s (Playwright 30, axe 0 violations) · 27 s total.
  - AC1 on throwaway branch `probe/type-error` (deleted, never pushed; `git ls-remote` shows no probe refs):
    - `export const x: number = "a"` in `apps/web/lib/flags.ts` → `make ci` FAIL at **typecheck-web**
      (TS2322), later stages skipped; `git push origin probe/type-error` blocked by the pre-push hook.
    - `x: int = "a"` in `apps/api/app/api/v1/health.py` → `make ci` FAIL at **typecheck-api**
      (mypy `[assignment]`); push blocked again.
    - The first attempt at the API probe was itself blocked by the pre-commit hook (`ruff format` wanted two
      blank lines), confirming pre-commit lints only the changed app; the probe was re-spaced and re-run.
    - (`export` was added to the TS probe so eslint's unused-variable rule would not stop it at pre-commit.)
  - **Verified (hosted)**: GitHub Actions run 47650247632 (push to `main`, commit e1540df) is green, all four jobs succeeded (api, web, content-check,
    e2e): https://github.com/khabibro/hantopik/actions/runs/47650247632

### P1.7 — Auth, profile, consent, onboarding shell
AC1: without `ai_processing_overseas` consent, a consent-gated route returns 403 `consent_required`.
AC2: user A cannot read user B's profile or consents. AC3: an expired link shows a resend state in the web app.
- **Verified (local) 2026-12-06** on macOS 27.2.1, branch `m/p1.7-auth`. New dependency: PyJWT 2.15.1 (API).
  Decisions D-007 (auth in the API), D-008 (rewrite + cookies + CSRF header), D-009 (dev email/outbox),
  D-010 (web session gate, flags from GET /me).
  - `make ci` exit 0 — db-up · lint · typecheck · test · content-check · e2e all PASS, 38 s total.
    pytest **56 passed** (48 integration on `hantopik_test`, 8 unit) · vitest **31 passed** ·
    Playwright **49 passed** · axe **24 checks, 0 violations of any impact, 0 incomplete**.
  - Migration 0002: upgrade 0001 → 0002 on the dev DB; `alembic check` = "No new upgrade operations
    detected" (also asserted in pytest); downgrade to 0001 drops only the five 0002 tables (test); check
    constraints `ck_learner_profile_*` / `ck_consent_kind` enforced; deleting a user cascades to profile and consent.
  - **AC1** (`test_ac1_consent_gate`, test-only router using `require_consents(*REQUIRED_FOR_WRITING)`):
    403 `consent_required` with `details.missing = ["terms", "ai_processing_overseas"]`, then
    `["ai_processing_overseas"]` after terms, still 403 after `granted=false`, 200 after both granted,
    403 again after a newer `granted=false`.
  - **AC2** (`test_ac2_users_are_isolated`, `test_ac2_no_route_takes_a_user_id`): with B's profile and
    consents stored, A (cookie or Bearer) sees only A's own empty data; `user_id` in the query is ignored and in
    the body is refused (422); B's rows are unchanged. No `/api/v1` route has a path, query or header
    parameter naming a user or id.
  - **AC3** (Playwright `AC3: an expired link…`, vitest `CallbackHandler`): a link expired in the DB shows
    "This link has expired" with the email prefilled; resending from there sends a fresh link that signs in.
    A used link shows "This link was already used".
  - Auth (pytest): happy path creates `app_user` only on verify (`auth_sub = email:<uuid>`); tokens
    stored only as SHA-256; link TTL 15 min; expired 410 · reused 409 · invalid 400; 6th request in an hour
    429 (case-insensitive); `age_18_plus=false` 422 `age_required`; known and unknown emails get the same
    202 body; `signin_requested`/`signin_verified` events carry no email. JWT missing / bad signature /
    expired / garbage / `alg=none` / non-Bearer all 401. Refresh rotates within the family; replaying a
    rotated token → 401 `refresh_reused` and every token in the family is revoked; logout revokes and clears
    cookies. Cookie PUT without `X-Requested-With` → 403 `csrf`. Dev outbox 404 when `APP_ENV` is
    staging or production (and sign-in there is 503 `email_unavailable`, nothing logged). `JWT_SECRET`
    missing → refuses to start (local/staging/production), < 32 bytes rejected.
  - J1 (Playwright): /signin → "Check your email" → link from the dev outbox → /start/profile (range error
    shown and focused, then saved) → /start/consent (DRAFT banner, research OFF by default, required items
    enforced) → /today; GET /me shows the profile and consents `draft-1` (research `granted=false`); account
    menu shows the email; Sign out → /signin and /today redirects again. Also: unauthenticated /today,
    /write, /start/* → `/signin?next=…`; a forged `ht_access` cookie is rejected; `next` survives sign-in and
    onboarding; the shell sends users without a profile/consents to onboarding; a missing access cookie is
    refreshed silently (new `ht_access`, rotated `ht_refresh`, both httpOnly); 429 shows the wait message.
  - axe at 360 and 1280: /signin (form, field errors, "Check your email"), /start/profile, /start/consent,
    /auth/callback (invalid link), the four shell pages, /practice and /. No horizontal scroll on any of them
    at 360 px; screenshots reviewed.
  - Manual smoke with the real `.env` (APP_ENV=local): migrate, API starts, magic link → 202, link printed in the
    API log and in the outbox, verify → 200 with `ht_access`/`ht_refresh` httpOnly, SameSite=Lax, no `Secure`.
  - Fixes during verification: the 422 handler returned `exc.errors()` raw (a `ValueError` in `ctx` could not
    be serialised, and `input` echoed the request), so it now returns type/loc/msg only. Settings errors no longer echo
    their input (could include secrets). Tests that set cookies with `domain="testserver"` were not sending them
    (the jar uses `testserver.local`); they now send an explicit Cookie header and assert the error code.
  - Hosted run: check https://github.com/khabibro/hantopik/actions after push.

### A0 — Audit + architecture docs
AC: inventory of the repo vs the engineering prompt; a gap list; `docs/architecture/*` drafted; the D-011 proposal written.
- **Verified (local) 2026-12-06** on branch `m/a0-audit`, from `main` = `162d9c4`.
  - Inventory and gap list: `docs/architecture/a0-audit.md` (section-by-section fit, gaps ordered by milestone,
    7 conflicts/questions, missing inputs). Route list checked against the live OpenAPI spec (9 operations).
  - Drafted: `docs/architecture/{system-overview, monorepo-boundaries, backend-modules, admin, database, security}.md`
    and `docs/api/overview.md`. Each separates what is built (Now) from what is planned (Target + milestone).
  - D-011: options, pros, cons and migration paths in `docs/architecture/d-011-content-authoring.md`; recorded as
    OPEN in DECISIONS (no option chosen). D-012 (admin session isolation) recorded as PROPOSED.
  - A-milestones A0–A10 added above with dependencies and build order.
  - No application code changed: the diff touches only `docs/` and `README.md` (README's references to the missing
    `MASTER_PLAN.md`/`TASKS.md` replaced). Every repo path the new docs reference exists, except those they
    describe as missing or planned.
  - `make ci` exit 0 (42 s): lint, typecheck, pytest 56, vitest 31, Playwright 49 incl. axe, content-check.
  - Addendum v2.1 applied the same day (docs only): student sections and routes, per-section flags, mobile bar,
    shared item/attempt model and bank engine recorded as D-013; L0–L4 inserted after A6 with dependencies; A8 split
    (local disk now, S3 after the hosting decision); a0-audit questions 2 and 4 resolved, new notes in a0-audit §6.
  - **Verified (hosted):** GitHub Actions run 47654549703 (A0, commit 811d0f0) and run 47655698035 (addendum, commit
    72a7fd4) are green, all four jobs: https://github.com/khabibro/hantopik/actions/runs/47654549703,
    https://github.com/khabibro/hantopik/actions/runs/47655698035

### A1 — Monorepo foundation
AC: pnpm workspace + turbo; packages/tsconfig, eslint-config; packages/types generated from OpenAPI with a CI check
that fails if stale; packages/api-client; apps/web switched with no behaviour change; `make ci` green; hosted CI green.
- **Verified (local) 2026-12-06** on macOS 27.2.1, branch `m/a1-monorepo` from `main` = `a9b693a`. Node 22.23.1,
  pnpm 9.15.0 (root `packageManager`), turbo 2.11.14, openapi-typescript 7.13.0. Decision D-014.
  - `make ci` exit 0 with the turbo cache cleared (41 s): db-up · lint · typecheck · **types** · test · content-check ·
    e2e all PASS. pytest **56 passed** · vitest web **31 passed** (unchanged) + api-client **15 passed** (new) ·
    Playwright **49 passed** · axe **24 checks, 0 violations of any impact, 0 incomplete**. `make build` (turbo) OK.
  - No behaviour change, checked: the web app's effective `tsc --showConfig` is byte-identical before and after
    the switch to `@hantopik/tsconfig`; its effective ESLint config is identical except the new
    `no-restricted-imports` boundary rule; all 575 packages in the old lockfile are still resolved at the same
    versions (added only turbo, openapi-typescript, typescript-eslint 8.74.0 and their dependencies). Existing
    vitest, Playwright and axe tests were not edited. The web keeps its `apiFetch`/`refreshSession`/`goToSignin`
    exports, so no call site changed; the client sends the same `fetch(url, init)` the existing tests assert on.
  - Types staleness (`make types-check`, CI job `types`): passes on a clean tree; adding a field to the API's
    `Health` model without regenerating → exit 2 "packages/types is stale"; a committed hand edit of
    `src/openapi.ts` (throwaway branch, deleted) → exit 2. The export is identical with a hostile env
    (`JWT_SECRET=short`, bogus `DATABASE_URL`).
  - Typed client: a probe file with an unknown path, a wrong body, an undefined method, a missing body and a wrong
    response type gave 5 tsc errors on exactly those lines. api-client tests were mutation-checked: removing the
    single flight, the `/auth/*` exclusion or the CSRF header each fails a test.
  - Boundary rule: `../../admin/...`, `../../../apps/admin/...` and `hantopik-admin/...` imports are rejected; `@/`,
    relative in-app and `@hantopik/*` imports pass.
  - Reviews (WORKFLOW): security-reviewer: no CRITICAL/HIGH/MEDIUM. fastapi-reviewer: no CRITICAL/HIGH/MEDIUM; its
    LOW 1 (a bad local `.env` could break the export) fixed in this milestone. Noted for later: the OpenAPI spec
    documents 422 as FastAPI's `HTTPValidationError` and lists no other error responses, so the generated types
    have no error schema (the client parses the error shape at runtime); `scripts/` is not under `mypy app`.
    `pnpm audit --prod`: 4 advisories (2 high, 2 moderate), all `postcss@8.4.31` inside `next@15.5.29`, the same
    as on `main` (fix with a Next bump).
  - Kept outside the client on purpose: the web middleware's server-to-server `/me` + refresh with cookie forwarding
    (D-010), because the client must not know cookie names (monorepo-boundaries).
  - Carried over from the A0 gap list, not in the A1 AC (several would change behaviour): security headers for web,
    tighter CORS, `/api/docs` basic auth outside local/test, env validation script per mode, `docs/operations/`,
    `docs/domains/`, `docs/archive/`, `AGENTS.md`.
  - **Verified (hosted):** GitHub Actions run 47660001030 (merge commit 1435349) is green, all five jobs (api, web +
    packages, types, content-check, e2e): https://github.com/khabibro/hantopik/actions/runs/47660001030
