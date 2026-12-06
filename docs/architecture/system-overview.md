# System overview

Status: draft (A0, 2026-12-06). **Now** = built and verified. **Target** = planned, with the
milestone that delivers it. Decisions in `docs/DECISIONS.md` override this file.

## What HanTopik is

A TOPIK II score-improvement platform, not a general Korean course. Two learning loops:

- **Writing (flagship):** diagnose → link the error to a verified lesson or structure → mandatory
  rewrite → unseen transfer test → update the plan.
- **Listening / reading:** attempt → check → find the evidence → analyse the trap → save to the bank →
  retest.

Launch scope: writing, listening, reading, mock exams, and three knowledge banks (writing, listening,
reading) that share one bank engine with spaced review timed back from the exam date (D-003).
Out of scope: vocabulary cards, a generic materials CMS, gamification.

## Components

```
            browser (learner)                     browser (staff)
                   │                                     │
     https://hantopik.com                  https://admin.hantopik.com          (hosts: P1.5)
                   │                                     │
        ┌──────────▼──────────┐               ┌──────────▼──────────┐
        │ apps/web  (Next.js) │               │ apps/admin (Next.js)│  Target: A3
        │ :3000               │               │ :3001               │
        │ /api/v1/* rewrite ──┼───┐       ┌───┼── /api/v1/* rewrite │
        └─────────────────────┘   │       │   └─────────────────────┘
                                  ▼       ▼
                        ┌──────────────────────────┐
                        │ apps/api (FastAPI) :8000 │──── worker (job table)   Target: P2.3
                        └────────────┬─────────────┘         │
                                     ▼                        ▼
                              Postgres 16  ◄──────────────────┘
                                     │
                    object storage (Target: A8)   AI provider via adapter (Target: P2.4)
                                                   email provider (Target: P1.5)
```

| Component | Now | Target |
|---|---|---|
| `apps/web` | Sign-in, onboarding, shell with placeholder pages | Feature folders for today, write, practice, mock, banks, library, progress, settings (P2.x+) |
| `apps/admin` | — | Staff dashboard (A3 to A10), see `admin.md` |
| `apps/api` | Health, auth, `/me`, consents, dev outbox | Domain modules, see `backend-modules.md` |
| Worker | — | Same codebase as the API, polls the `job` table with `FOR UPDATE SKIP LOCKED` (P2.3) |
| Postgres 16 | docker-compose locally, service container in CI | Managed instance once hosting is chosen (P1.5) |
| Object storage | — | Storage interface: local disk in dev, S3-compatible later (A8) |
| AI provider | — | Adapter with roles evaluator / verifier / rewrite_check; FakeProvider in local and CI (P2.4) |
| Email | Console sender + `dev_outbox` (D-009) | Real provider (P1.5) |

## Request path (Now)

1. The browser only talks to its own app's origin. `/api/v1/*` is rewritten by Next.js to the API
   (D-008), so session cookies are first-party and host-only.
2. Next.js middleware gates the protected routes: it calls `GET /api/v1/me` server-to-server, refreshes
   once on 401, and passes the result to server components (D-010).
3. The API authenticates with the `ht_access` cookie or a Bearer token, takes the user id from the
   token only, and checks CSRF on cookie-authenticated writes.

## Environments

| `APP_ENV` | Used for | Specifics |
|---|---|---|
| `local` | `make dev` | Cookies not `Secure`; dev outbox mounted; link printed in the API log |
| `test` | pytest, Playwright, CI | Random `JWT_SECRET` allowed; dev outbox mounted; `Secure` cookies |
| `staging` | Not deployed yet (P1.5) | No dev outbox; draft content may be served |
| `production` | Not deployed yet | No dev outbox; draft content never served; OpenAPI behind basic auth (Target) |

## Related documents

- `monorepo-boundaries.md`: what each app and package owns and must not own.
- `backend-modules.md`: API module layout and rules.
- `database.md`: tables now and planned.
- `security.md`: controls now, gaps, and planned controls.
- `admin.md`: admin app structure, roles and modules.
- `../api/overview.md`: API conventions, endpoints and error codes.
- `a0-audit.md`: gap list against the engineering prompt.
