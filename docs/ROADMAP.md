# Roadmap

The full 51-milestone roadmap, release gates and tracker live in the **HanTopik Build Playbook**
(section 3). This file mirrors the Technical MVP part and the build status.

Statuses: Not started · Ready · In progress · In review · Verified · Blocked · Dropped

| ID | Milestone | Needs | Status |
|---|---|---|---|
| P1.1 | Repo scaffold | — | In review |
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
- Written 2026-12-06 in a sandbox without package-registry access: Python syntax, shell syntax,
  Makefile parsing and content-check were run; `make dev` / `make test` were **not** run.
- To verify: on a machine with Docker, run `make dev`, open `/api/v1/health` and `:3000`, then `make test`.
  Commit the generated `apps/api/uv.lock` and `apps/web/pnpm-lock.yaml`.
