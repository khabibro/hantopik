# HanTopik

[![CI](https://github.com/khabibro/hantopik/actions/workflows/ci.yml/badge.svg)](https://github.com/khabibro/hantopik/actions/workflows/ci.yml)

TOPIK II score-improvement platform. The core learning loop:
**diagnose → link the error to a verified lesson or structure → mandatory rewrite → unseen transfer test → update the plan.**

## Layout

```
apps/api     FastAPI modular monolith (Python 3.12, SQLAlchemy 2, Alembic, Pydantic v2, pytest)
apps/web     Next.js App Router (TypeScript, Tailwind, vitest)
content/     Lessons, structures, items, taxonomy as YAML + JSON Schema (reviewed by PR)
eval/        Evaluation fixtures and gold sets
docs/        DECISIONS.md, ROADMAP.md, WORKFLOW.md, architecture/, api/
scripts/     dev runner, content check
```

## Requirements

- Docker (for Postgres 16)
- [uv](https://docs.astral.sh/uv/) (installs Python 3.12 if missing)
- Node 20+ and pnpm 9 (`corepack enable`)
- GNU make

## Setup (fresh clone, about 5 minutes)

```bash
git clone https://github.com/khabibro/hantopik.git
cd hantopik
make dev        # creates .env, installs deps, starts Postgres, runs API + web
```

Then open:

- API health: http://localhost:8000/api/v1/health → `{"status":"ok", ...}`
- API docs: http://localhost:8000/api/docs
- Web: http://localhost:3000

Signing in locally: open http://localhost:3000/signin and ask for a link. No email is sent in
`APP_ENV=local`; the link is printed in the API log and returned by
`http://localhost:3000/api/v1/dev/outbox?email=<you>` (D-009). The API needs `JWT_SECRET` in `.env`
(`make .env` generates one for a fresh clone; D-007).

## Everyday commands

| Command | What it does |
|---|---|
| `make dev` | Postgres + API (:8000) + web (:3000) |
| `make test` | pytest + vitest |
| `make lint` | ruff + eslint |
| `make typecheck` | mypy (strict) + tsc |
| `make content-check` | validate `content/` |
| `make db-up` / `make db-down` | start / stop Postgres |
| `make e2e` | Playwright + axe (not part of `make test`, D-006) |
| `make ci` | full local CI: lint → typecheck → test → content-check → e2e |

CI (GitHub Actions) runs the same granular targets (`lint-api`, `typecheck-api`, `test-api`, `lint-web`,
`typecheck-web`, `test-web`, `content-check`, `e2e`). Git hooks in `.githooks/` (enabled with
`git config core.hooksPath .githooks`): pre-commit lints the changed app, pre-push runs `make ci`.
See `docs/WORKFLOW.md`.

## Rules that do not change without a decision entry

- REST under `/api/v1`, JWT as `Authorization: Bearer` or the `ht_access` cookie (D-007, D-008),
  error shape `{"error": {"code", "message", "details"?}}`.
- `user_id` always comes from the verified token, never the request body.
- Jobs use a Postgres `job` table with `SELECT … FOR UPDATE SKIP LOCKED`. No Redis, no vector DB.
- AI calls go through the provider adapter; `FakeProvider` is the default locally and in CI.
- Error → lesson links resolve only through `content/taxonomy/error_map.yaml`.
- Scores show as bands; numeric ranges stay behind the `scores_numeric` flag.
  Every score surface says: *AI estimate – not an official TOPIK score*.
- No copyrighted book text anywhere in the repo, DB, fixtures or prompts.

See `docs/DECISIONS.md`, `docs/ROADMAP.md` and `docs/architecture/system-overview.md`.
