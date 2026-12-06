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

## Pending (needs the founder)
- Hosting for staging (blocks P1.5).
- Magic-link email provider (blocks P1.7 in staging).
