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
| P1.7 | Auth, profile, consent, shell | P1.4 | In progress |
| P2.1 | Content pipeline (minimal) | P1.2 | Not started |
| P2.2 | Rule engine core | P1.2 | Not started |
| P2.3 | Q54 workspace + submission + worker | P1.7, P2.1, P2.2 | Not started |
| P2.4 | AI evaluation v0 | P2.3 | Not started |
| P2.5 | Feedback + linked lesson + mandatory rewrite | P2.4 | Not started |
| P2.6 | Transfer test, learning state, minimal Today/Progress | P2.5 | Not started |
| P2.7 | Q53 slice (chart, figures, number check) | P2.6 | Not started |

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
