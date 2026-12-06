# Admin dashboard (apps/admin)

Status: draft (A0, 2026-12-06). Nothing here is built yet; the shell arrives in A3. Structure follows the
Mahallify admin app as described in the engineering prompt (the source repo was not readable from here).

## Principles

- A separate Next.js app on `:3001` (production: `admin.hantopik.com`, `noindex`), talking to the same API
  through its own `/api/v1/*` rewrite.
- One identity system (magic link, D-007) with a staff-only session: learners get a 403 page. Session
  isolation from the student app is described in `security.md` (pending D-012).
- **All authorisation is enforced by the API.** The admin UI hides what a role cannot do, but every
  admin route declares `require_permission(…)`.
- Every number comes from a real query. No placeholder figures: empty states when there is no data,
  "not measured yet" for gate metrics until eval runs exist. Charts show their date range and source.
- Dense, neutral style: same token *system* as the student app (names, scale), its own palette.
- Server-side pagination, sorting and filtering for every table; confirmation dialogs for destructive
  actions; loading, empty and error states everywhere.

## App structure

```
apps/admin/
  app/
    login/                    magic-link sign-in (staff)
    auth/callback/
    (dashboard)/
      layout.tsx              sidebar, top bar (env badge LOCAL / STAGING / PROD), breadcrumbs
      page.tsx                Overview
      users/  content/  listening/  reading/  items/  mocks/  reviews/  ai-ops/
      analytics/  roles/  audit/  settings/
    forbidden/                403 page (signed in, not staff)
  features/<module>/          components, hooks (TanStack Query), columns, forms per module
  lib/api.ts                  wraps packages/api-client
  lib/auth.ts                 session gate (middleware helper), current staff user
  lib/roles.ts                role → visible sections (UI only; mirrors the API's map, read from it)
  middleware.ts
```

Libraries: TanStack Query for server state, Recharts for charts (A3 if Overview needs charts, otherwise
A10). Both are recorded as new dependencies in the milestone that adds them.

## Roles

| Role | Can | Cannot |
|---|---|---|
| `learner` | Student app only | Any admin route (403 page) |
| `support` | View users, consent history, attempts; handle export and deletion requests | Change roles, publish content, read essay text unless granted `essays.read` (each read audited) |
| `reviewer` | Evaluation review queue, content review | Publish content |
| `content_manager` | Edit and publish content, items, mocks, media | Users' roles, settings |
| `admin` | Everything except managing admin/super_admin roles and sensitive settings | Those two |
| `super_admin` | Everything | — (assigned only by `make grant-super-admin EMAIL=…`) |

Permissions (code-defined in `modules/rbac/permissions.py`, A2): `users.read`, `users.suspend`,
`users.role.change`, `essays.read`, `privacy.requests.handle`, `content.read`, `content.edit`,
`content.publish`, `reviews.handle`, `media.upload`, `mocks.edit`, `mocks.publish`, `analytics.read`,
`audit.read`, `settings.edit`, `ai_ops.read`, `ai_ops.budget`. (`essays.read` and
`privacy.requests.handle` are proposed additions, see a0-audit §4.5.)

## Modules and milestones

| # | Module | Milestone | Depends on |
|---|---|---|---|
| 1 | Overview: signups, active learners 7/28 d, submissions, rewrite completion, transfer pass rate, L/R and mock attempts, job queue health, AI spend vs budget, gates G1/G2/G3 | A3 (metrics with data), grows with P2.x | A2 |
| 2 | Users: search, filter, sort, paginate; detail; suspend/reactivate; role change; export/deletion requests | A4 | A3 |
| 3 | Content (writing): Stage A read-only browser, preview identical to the student render, versions and diff, content-check status | A5 | P2.1, A3 |
| 3b | Content authoring (Stage B) | A7 | **D-011 approval**, A5 |
| 4 | Listening: items, options, transcript, evidence span, trap type, audio upload | A8 (upload, local disk first), A9 | A3; S3-compatible backend after the hosting decision |
| 5 | Reading: passages and items with evidence and traps | A9 (items authored as YAML until then, L1) | A5, L1 |
| 6 | Question bank: the L1 item model for all sections, bulk import/export | A9 | A5, L1, A8 |
| 7 | Mock exams: TOPIK II PBT structure (S1 listening 50 q / 60 min + writing 4 q / 50 min; S2 reading 50 q / 70 min), frozen snapshots, per-item stats (student side: L4) | A9 | A9 item model |
| 8 | Reviews: flagged evaluation reports, per-issue labels feeding eval/ (G2, G3) | A6 | P2.4 |
| 9 | AI ops: ai_call_log metadata, cost by day and role, error rate, p95 latency, budget cap and pause, daily caps (D-002) | A6 | P2.4 |
| 10 | Analytics: date-filtered trends, each chart tested against seeded fixtures | A10 | data from P2.x |
| 11 | Roles and permissions matrix, role assignment (audited) | A4 | A2 |
| 12 | Audit log viewer (filter by actor, action, entity, date) | A4 | A2 |
| 13 | Settings: flags, registration open/closed + pilot cap, maintenance mode, daily limits, AI budget; sensitive keys need super_admin | A4 or A6 | A2 |

## Testing

- vitest for logic (role → navigation, table state, formatters).
- Playwright flows: admin login, learner refused, user suspend, content preview, review queue, mock
  publish (each in its milestone).
- axe at 1280 and 1024 px, 0 serious or critical.
