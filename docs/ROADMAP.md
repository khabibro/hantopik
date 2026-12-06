# Roadmap

The full 51-milestone roadmap, release gates and tracker live in the **HanTopik Build Playbook**
(section 3). This file mirrors the Technical MVP part and the build status.

Statuses: Not started · Ready · In progress · In review · Verified · Blocked · Dropped

| ID | Milestone | Needs | Status |
|---|---|---|---|
| P1.1 | Repo scaffold | — | Verified |
| P1.2 | API skeleton, DB, migration 0001 | P1.1 | Not started |
| P1.3 | Web skeleton, tokens, 5-destination shell | P1.1 | Not started |
| P1.4 | CI (GitHub Actions) | P1.2, P1.3 | Not started |
| P1.5 | Staging deploy + Sentry | P1.4, P0.1 | Blocked (hosts not chosen) |
| P1.6 | Landing + waitlist | P1.5 | Not started |
| P1.7 | Auth, profile, consent, shell | P1.4 | Not started |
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
