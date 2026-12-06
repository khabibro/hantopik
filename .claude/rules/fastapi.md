---
paths:
  - "apps/api/**/*.py"
---
<!-- Adapted from everything-claude-code (MIT), rules/python/fastapi.md, 2026-12-06. Licence: .claude/THIRD_PARTY_NOTICES.md -->

# FastAPI rules (apps/api)

Guidance for writing API code. Decisions in `docs/DECISIONS.md` win over this file; module layout is
in `docs/architecture/backend-modules.md`. `make ci` is the gate.

## Structure
- App construction stays in `create_app(settings)`; routers are mounted by `build_router(settings)`.
- Routers are thin: parse, call one service function, return a schema. Business rules and SQL live
  in services and repositories.
- Separate request, update and response schemas. Pydantic is the single source of validation; TS
  types are generated from the OpenAPI, never hand-written.
- Database sessions, the current user, consents and (from A2) permissions come from dependencies.

## Sync, not async (D-001)
- Routes and dependencies are plain `def` with the sync SQLAlchemy `Session`.
- Never use the sync session inside `async def`. Do not introduce async DB drivers or `requests`
  inside routes without a decision entry.
- Do not create `SessionLocal()` or long-lived clients inside handlers.

## Responses and errors
- Use `response_model` on every route that returns application data. Success bodies are plain JSON.
- Raise `ApiError(status, code, message, details?)`. Add new codes to `docs/api/overview.md`.
- Never return passwords (there are none), tokens, token hashes or internal auth state.

## Security
- The user id comes from `current_user()` only; learner routes never take a user id.
- Cookie-authenticated writes need the CSRF header (handled by `current_user()` / `check_csrf()`).
- Keep CORS origins explicit and environment-specific; never `*` with credentials.
- Rate limits live in Postgres. Redact tokens, cookies and essay text from logs.

## Data
- Every model change ships with a hand-written Alembic migration; `alembic check` stays clean.
- `consent` (and `audit_log` from A2) are append-only: no UPDATE/DELETE paths.

## Testing
- Integration tests run on `hantopik_test` (real Postgres), never SQLite.
- Override the exact dependency used by `Depends`; clear `app.dependency_overrides` afterwards.
- Every new learner route gets an isolation test (user A cannot reach user B's data).
