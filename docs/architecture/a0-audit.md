# A0 audit: repo vs the Master Engineering Prompt v2 (2026-12-06)

Point-in-time report, taken at `main` = `162d9c4` (P1.7 merged, hosted CI run 47653014031 green).
Updated the same day for addendum v2.1 (student sections and L-milestones, D-013).
When the gaps below are closed, move this file to `docs/archive/`.

Sources compared: `docs/DECISIONS.md` (D-001 to D-010), `docs/ROADMAP.md`, `docs/WORKFLOW.md`,
`README.md`, the code, and the Master Engineering Prompt v2 (sections 1 to 9). Where they disagree,
the decision entries win (prompt section 1) and the conflict is listed in section 4 below.

## 1. Inventory (what exists)

| Area | Now |
|---|---|
| Layout | `apps/api`, `apps/web`, `content/` (README only), `eval/` (README only), `docs/`, `scripts/`, `.githooks/`, `.github/workflows/ci.yml`, `Makefile`, `docker-compose.yml`. No `apps/admin`, `packages/`, `infra/`, root `package.json`, `pnpm-workspace.yaml` or `turbo.json`. |
| API | FastAPI 0.165, Python 3.12, uv, sync SQLAlchemy 2.1 + psycopg 3, Alembic, Pydantic v2, PyJWT. ~1,100 lines in `app/`. Layered by kind, not by domain: `app/api/v1/*` (routers), `app/auth/*`, `app/core/*`, `app/db/models/*`. |
| Routes | `GET /health`, `POST /auth/{magic-link,verify,refresh,logout}`, `GET /me`, `PUT /me/profile`, `POST /me/consents`, `GET /dev/outbox` (local/test only). All under `/api/v1`. OpenAPI at `/api/docs` in every environment. |
| Database | Migrations `0001` (app_user, event, flag) and `0002` (learner_profile, consent, magic_link, refresh_token, dev_outbox). `alembic check` is asserted in pytest. |
| Auth | Magic link (15 min, single use, SHA-256 hashed), access JWT HS256 1 h, rotating refresh token 30 d with family reuse detection, cookies `ht_access`/`ht_refresh`, CSRF header, `current_user()`, `require_consents()`. Roles column exists (`learner`, `reviewer`, `admin`) but nothing checks it yet. |
| Web | Next.js 15 App Router, React 19, Tailwind 4 tokens, self-hosted Pretendard. Routes: `/`, `/signin`, `/auth/callback`, `/start/{profile,consent}`, shell `/today /write /library /practice /progress` (placeholders). Middleware session gate. Code organised as `app/`, `components/`, `lib/`; no `features/`. Own `pnpm-lock.yaml` and `packageManager` in `apps/web/package.json`. |
| Tests | pytest 56 (48 integration on `hantopik_test`), vitest 31, Playwright 49 incl. 24 axe checks (360 and 1280 px), all green locally and in CI. |
| CI | Jobs api, web, content, e2e; e2e starts the API against `hantopik_e2e_test`. `make ci` mirrors CI; pre-push runs it. |
| Content / eval | Placeholders. `scripts/content_check.py` only checks that YAML/JSON is UTF-8 (real checks arrive in P2.1). |
| Docs | `DECISIONS.md`, `ROADMAP.md`, `WORKFLOW.md`, `README.md`. The README lists `docs/MASTER_PLAN.md` and `docs/TASKS.md`, which are not in the repo. |

## 2. Fit against the prompt, section by section

Legend: ✅ in place · 🟡 partly · ❌ missing · ⚠️ conflict (see section 4).

| § | Requirement | State | Notes / milestone |
|---|---|---|---|
| 1 | Verified P1.1, P1.2, P1.3, P1.4, P1.7 | ✅ | Evidence in ROADMAP. |
| 2 | Three apps + `packages/*`, pnpm workspaces + Turborepo | ❌ | A1 (workspace, packages), A3 (admin). |
| 2 | Boundaries table | 🟡 | Drafted in `monorepo-boundaries.md` (this milestone). |
| 2 | Admin app structure (`(dashboard)`, `lib/{api,auth,roles}.ts`, `features/`, TanStack Query, Recharts) | ❌ | A3; Recharts with A10 (or A3 if Overview charts need it). |
| 2 | Facade + focused services, policy services | ❌ | A2 onwards; pattern in `backend-modules.md`. |
| 2 | Append-only audit in the same transaction | ❌ | A2. |
| 2 | Storage by object key | ❌ | A8 (after the storage decision). |
| 2 | Env validation script per mode, secret generation script | 🟡 | API validates `JWT_SECRET` at start-up; `make .env` generates it. No per-mode script. A1. |
| 2 | docs/ layout (architecture, security, operations, domains, archive) + short AGENTS.md | 🟡 | `architecture/` and `api/` drafted now; `operations/`, `domains/`, `archive/`, `AGENTS.md` missing. A1. |
| 2 | Playwright + axe as a first-class suite | ✅ | `apps/web/e2e/a11y.spec.ts`. |
| 3 | REST `/api/v1`, user_id from token, error shape | ✅ | Tested (AC2 of P1.7). |
| 3 | OpenAPI behind basic auth in staging/production | ❌ | `/api/docs` is open everywhere. Fix with A1 or P1.5 (no staging exists yet, so no exposure today). |
| 3 | Postgres job table + worker | ❌ | P2.3. |
| 3 | Kiwi, pure rule functions | ❌ | P2.2. |
| 3 | AI provider adapter, FakeProvider default | ❌ | P2.4. `.env.example` already has `AI_PROVIDER=fake`. |
| 3 | Content object fields, immutable versions, no draft in production | ❌ | P2.1. |
| 3 | Bands only, `scores_numeric` off | 🟡 | Flag seeded `false`; no score surfaces yet. |
| 3 | Privacy (no name/phone/birth date/address; append-only consents; 18+) | ✅ | P1.7. Export/deletion (MASTER_PLAN K) not built: student settings milestone + A4. |
| 4 | `packages/types` generated from OpenAPI with a staleness check | ❌ | A1. |
| 4 | `packages/api-client` | ❌ | A1; replaces `apps/web/lib/api.ts`. |
| 4 | `packages/ui` only when both apps need it | — | Not before A3. |
| 4 | `infra/` | ❌ | With P1.5 (move `docker-compose.yml` there then, or keep at root and record it). |
| 4 | `make web`, `make admin`, `make api` | 🟡 | `web` and `api` exist; `admin` with A3. |
| 5 | Domain modules (`app/modules/*`) with router/schemas/service/repository/models/policies | ❌ ⚠️ | Current layout is by kind. Move `identity` first (proposed: start of A2), then one module per milestone. |
| 5 | Structured JSON logs + request id | ❌ | A2 (audit rows need a request id). |
| 6 | Roles widened, permission map, `require_permission`, test that every admin route has one | ❌ | A2. |
| 6 | Suspension (`suspended_at`, reason, 403 `account_suspended`, revoke refresh families) | ❌ | A2. |
| 6 | Separate admin cookies; staff session 8 h absolute | ❌ ⚠️ | A3. See section 4, item 1: ports do not isolate cookies. |
| 6 | `make grant-super-admin EMAIL=` | ❌ | A2. |
| 7 | Admin modules 1 to 13 | ❌ | A3 to A10. |
| 8 | Student sections (addendum v2.1, D-013): Today, Writing Lab, Listening Lab, Reading Lab, Mock Exams, Knowledge Banks, Library, Progress; Settings in the account menu | ❌ | Shell today has Today, Write, Library, Practice (hidden), Progress. Navigation in L0; sections in P2.x and L1–L4. `features/` folder convention from A1. |
| 9 | Security headers on both apps | ❌ | A1 (web), A3 (admin). |
| 9 | Strict CORS allow-list | 🟡 | Origins are a list; methods and headers are `*`. Tighten in A1 (the browser is same-origin now, so CORS is barely used). |
| 9 | Rate limits in Postgres | 🟡 | Sign-in only. Evaluation (P2.4), uploads (A8). |
| 9 | Authorisation matrix test over OpenAPI × roles | ❌ | A2. |
| 9 | Isolation tests on every learner route | 🟡 | All current learner routes are covered (P1.7 AC2); the rule extends to each new route. |
| 9 | `make ci` for all three apps | 🟡 | Two apps today. |
| 9 | Architecture docs + `docs/api/overview.md` | 🟡 | Drafted in this milestone. |

## 3. Gap list, ordered by the milestone that closes it

1. **A1 Monorepo foundation**
   - Root `package.json`, `pnpm-workspace.yaml`, `turbo.json`; move the lockfile to the root and update the CI cache paths and `packageManager`.
   - `packages/tsconfig`, `packages/eslint-config`.
   - `packages/types`: generated with openapi-typescript from a **fixed** OpenAPI snapshot. The spec depends on `APP_ENV` (the dev outbox is mounted only in local/test), so generation must pin it, e.g. by exporting the spec with `APP_ENV=test`, and CI fails when the committed output differs.
   - `packages/api-client`: CSRF header, 401 → refresh once (single flight), error parsing. `apps/web` switched to it with no behaviour change.
   - Security headers for `apps/web`; tighter CORS; `/api/docs` basic auth outside local/test.
   - Env validation script per mode.
   - Docs: `docs/operations/`, `docs/domains/`, `docs/archive/`, `AGENTS.md`. Fix the README's references to missing files.
2. **P2.1, P2.2** as in the roadmap (they need the Build Playbook and MASTER_PLAN, which are not in the repo; see section 5).
3. **A2 RBAC + audit + suspension (migration 0003)**
   - Move the existing auth code into `app/modules/identity/` first, with tests unchanged.
   - Roles, permissions, `require_permission`, audit trigger, suspension, grant-super-admin CLI, authorisation matrix test, request id + JSON logs.
4. **A3 Admin shell**: admin cookies and session cap (needs the decision in section 4, item 1), `make admin`, CI job, axe at 1280 and 1024.
5. **A4 to A6** as listed in the roadmap.
6. **L0 Lab navigation**: rename Write → Writing Lab (`/write` redirects to `/writing`); Listening Lab and Reading Lab replace Practice; Mock Exams, Knowledge Banks; flags `listening_enabled`, `reading_enabled`, `mock_enabled`, `banks_enabled` seeded off; mobile bar Today / Writing / Listening / Reading / More (More: Mock, Banks, Library, Progress); Settings in the account menu. Retire `practice_enabled` and `/practice`.
7. **L1 → L2 → A8 → L3 → A9 → L4 → A7 → A10** as listed in the roadmap.

## 4. Conflicts and questions that need you

1. **Admin cookie isolation (blocks A3; auth model, so it needs your approval).** Browsers do not scope cookies by port. On `localhost:3000` and `localhost:3001`, host-only cookies are **shared**, so the admin app, using the same names (`ht_access`, `ht_refresh`), would overwrite the student session and the reverse. In production the hosts differ (`hantopik.com` vs `admin.hantopik.com`) and host-only cookies are isolated. Proposal for a D-012 entry:
   - Admin cookies get their own names (`ht_admin_access`, `ht_admin_refresh`). That keeps local dev working and makes the two sessions distinct on the API side too.
   - The access token gets an audience claim (`aud=web` / `aud=admin`). The API accepts only the matching cookie per app and refuses learner tokens on admin routes.
   - Staff refresh families carry a start time (new column `session_started_at`, or `min(created_at)` of the family). Refresh is refused 8 h after it.
2. ~~What "Practice" means.~~ **Resolved by addendum v2.1 (D-013):** Practice is replaced by Listening Lab and Reading Lab in L0; `/practice` and `practice_enabled` are retired there. The API module that holds the shared listening/reading attempt model keeps the working name `practice/` (prompt section 5) unless you prefer `labs/`.
3. **Domain-module layout.** D-001 fixes the stack but not the folder layout, so moving to `app/modules/*` needs no new decision. It does change every import path. Proposal: one `identity` move at the start of A2, behaviour unchanged.
4. ~~`practice_enabled` in the flag table.~~ **Resolved by D-013:** A2 does not seed it. L0 seeds `listening_enabled`, `reading_enabled`, `mock_enabled`, `banks_enabled` (all `false`) and removes `practice_enabled` from the web defaults.
5. **Permission list gaps.** Section 6 mentions `essays.read` and support handling export/deletion, but the example permission list has no `essays.read` or privacy-request permission. A2 will add `essays.read` and `privacy.requests.handle` unless you name them differently.
6. **docs layout wording.** Section 2 lists `docs/security/` while section 9 puts `security.md` under `docs/architecture/`. A0 follows section 9 (the A0 AC). `docs/security/` can hold incident and threat-model material later.
7. **Audit "append-only in the database".** A trigger blocks `UPDATE`/`DELETE` for roles that obey triggers. The table owner (the app's DB role today) can disable triggers, and `TRUNCATE` bypasses row triggers. Proposal for A2: a `BEFORE TRUNCATE` statement trigger as well, and, once hosting exists, a separate migration role that owns the tables and an app role that only has `INSERT, SELECT` on `audit_log`.

## 5. Missing inputs

- **MASTER_PLAN** (J.1 schema, K export/deletion, H.4 caps, API-04) and the **HanTopik Build Playbook** (full roadmap, P2.x acceptance criteria) are referenced everywhere but are not in the repo. P2.1 needs the playbook text. Please add them under `docs/` (or say where they live).
- **Mahallify**: `github.com/khabibro/Mahallify` is not publicly readable from here (404), so the boundaries table and admin structure follow the description in the prompt, not the source.
- Hosting, storage and email provider (P1.5) remain open; A8 and staging sign-in depend on them.

## 6. Notes on addendum v2.1 (L-milestones)

- **One item model, two milestones.** L1 creates reading items (from `content/` YAML via P2.1) and the shared
  attempt/answer model before A9 builds the admin question bank. L1 therefore defines the item and attempt
  tables for *all* sections (`section`, `item_type`), and A9 extends them (bulk import/export, mock snapshots,
  statistics) rather than creating a second model.
- **Writing bank input.** L2's Writing bank is fed by resolved writing issues, which exist only after P2.5
  (feedback + rewrite); Today's due reviews need P2.6. L2 depends on both.
- **Draft items.** L1 and L3 ship 10 draft original items each. Drafts are never served when
  `APP_ENV=production`, and the sections stay behind their flags until verified, so this is consistent.
- **Original audio for L3** has to be produced (recorded or commissioned) with a `rights_class`; that is
  an input from you before L3.
- **A8 is no longer fully blocked:** local-disk storage comes first; only the S3-compatible backend waits for
  the hosting decision.
- **Mobile bar of five** (Today, Writing, Listening, Reading, More): with the 44 px target rule from P1.3,
  five items fit at 360 px (72 px each). The P1.3 shell tests that expect four links change in L0.
