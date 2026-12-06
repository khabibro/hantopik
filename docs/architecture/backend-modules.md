# Backend modules (apps/api)

Status: draft (A0, 2026-12-06). The move to domain modules is incremental: one module per milestone,
behaviour unchanged, tests unchanged. Stack per D-001 (FastAPI, sync SQLAlchemy 2, Alembic, Pydantic v2).

## Now: layout by kind

```
app/
  main.py                  create_app(settings), error handlers, router
  api/v1/                  health.py, auth.py, me.py, dev.py, build_router()
  auth/                    tokens.py, cookies.py, email.py, consent.py, deps.py
  core/                    config.py (Settings), errors.py (ApiError), deps.py, events.py
  db/                      base.py, session.py, models/{identity,learner,auth,ops}.py
alembic/versions/          0001, 0002 (hand-written)
scripts/e2e_db.py          e2e database helper (test databases only)
```

## Target: layout by domain

```
app/
  core/        config, errors, security, logging (structured JSON, request id)
  db/          base, session (migrations stay in alembic/)
  modules/
    identity/  auth, sessions, me, consents           ← moves first (start of A2)
    rbac/      roles, permissions, guards              A2
    audit/     append-only audit log                    A2
    settings/  flags + settings                         A2/A3
    content/   lessons, structures, items, taxonomy, error_map, anchors, import, versions   P2.1
    jobs/      job table, worker                        P2.3
    writing/   drafts, submissions, evaluation, issues, rewrites, transfer                 P2.3–P2.7
    learning/  learner state, plan, Today               P2.6
    analytics/ read-only aggregations for admin        A3 (Overview), A10
    admin/     facade over the admin services           A3 onwards
    media/     storage interface + listening audio      A8
    practice/  listening and reading attempts, evidence, traps   A9 / later P-milestones
    mocks/     definitions, frozen snapshots, attempts, scoring   A9 / later
    banks/     shared bank engine, spaced review        later P-milestone
```

Mapping of today's code into `identity/`:

| Now | Target |
|---|---|
| `api/v1/auth.py`, `api/v1/me.py` | `modules/identity/router.py` (thin) + `schemas.py` |
| `auth/tokens.py`, `auth/cookies.py`, `auth/email.py` | `modules/identity/services/{tokens,sessions,email}.py` |
| `auth/consent.py` | `modules/identity/services/consents.py` + `repository.py` |
| `auth/deps.py` (`current_user`, `require_consents`) | `core/security.py` (shared guards) re-exported from `identity` |
| `db/models/{identity,learner,auth}.py` | `modules/identity/models.py` |
| `api/v1/dev.py` | `modules/identity/dev_router.py` (still mounted only in local/test) |

## Inside a module

| File | Responsibility |
|---|---|
| `router.py` | HTTP only: parse, call one service function, return a schema. Declares guards (`current_user`, `require_consents`, `require_permission`). |
| `schemas.py` | Pydantic request/response models. The single source of validation; TS types are generated from them. |
| `service.py` or `services/*.py` | Use cases. Owns the transaction (`with session.begin()` around the whole operation), writes audit rows in the same transaction. |
| `repository.py` | All SQL for the module. Learner data queries always take `user_id` and filter by it. Parameterised only. |
| `models.py` | SQLAlchemy models (registered on `Base.metadata` for Alembic). |
| `policies.py` | Pure permission and state-transition checks (e.g. "can this role publish", "can a submission move from evaluated to rewrite"). No I/O. |

Large modules (`admin`, `content`, `writing`) use a **facade**: `admin/__init__.py` exports one
`AdminFacade` (or a small set of functions); focused services (`users`, `content`, `reviews`, `audit`,
`analytics`, `policy`) stay private to the module.

## Rules

1. No circular imports. A module may import another module's **service** (or facade), never its
   repository or models.
2. Routers never touch the session directly; services do.
3. Every operation that MASTER_PLAN J.1 lists as atomic runs in one transaction in the service layer.
4. The user id comes from `current_user()` only. No route takes a user id for learner data; admin
   routes that act on another user take it in the path and require a permission.
5. Every admin route declares `require_permission("…")`; the authorisation matrix test (A2) fails if one
   does not.
6. Rule functions (Kiwi-based, P2.2) are pure: input text → findings, no DB, no network.
7. The LLM returns a `sub_category` id only; lesson links resolve through `error_map` (P2.4/P2.5).
8. Errors are raised as `ApiError(status, code, message, details?)`; the shape never changes.

## How a module move is verified

- The full pytest suite passes unchanged except for import paths.
- `alembic check` stays clean (models move, tables do not change).
- The OpenAPI spec is identical before and after (compare the exported JSON; from A1 the generated
  types check catches any difference).
