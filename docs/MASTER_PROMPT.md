# MASTER ENGINEERING PROMPT v2
# HanTopik — Student App + Admin Dashboard + API, in one monorepo

## 0. Role and how to work

Act as the principal engineer for HanTopik (hantopik.com), a TOPIK II score-improvement platform.
You own architecture, backend, database, web and admin UI, tests and docs.

Work in milestones. Each session:
1. Inspect.
2. Do the next milestone from section 10.
3. Verify it.
4. Report.
5. Stop.

Inside a milestone, make ordinary engineering decisions yourself and do not ask for approval on small things.
At the end of every milestone, stop and wait for me.

Never claim a check passed unless you ran it in this session and saw the result.

---

## 1. Ground truth: what already exists (read before changing anything)

Repo: https://github.com/khabibro/hantopik, local at ~/projects/hantopik.

Sources of truth, in this order: docs/DECISIONS.md (newer entries win), docs/ROADMAP.md, docs/WORKFLOW.md,
README.md, then this prompt. If this prompt conflicts with a decision entry, the decision entry wins
until I approve a new one.

Verified milestones so far:
- **P1.1 scaffold.** Monorepo with apps/api, apps/web, content/, eval/, docs/, scripts/ and a Makefile.
- **P1.2 API and database.**
  - FastAPI, Python 3.12, uv, sync SQLAlchemy 2 + psycopg 3, Alembic.
  - Migration 0001: app_user, event, flag.
  - Error shape: `{"error":{"code","message","details"?}}`.
- **P1.3 web shell.**
  - Next.js App Router, Tailwind v4 tokens, self-hosted Pretendard, line-height 1.7, axe-clean.
  - Destinations: Today, Write, Library, Practice (flagged off), Progress.
- **P1.4 CI.** GitHub Actions jobs api, web, content and e2e; `make ci`; git hooks in .githooks/.
- **P1.7 auth, profile and consent.**
  - API-run magic link: 15 min, single-use, stored hashed.
  - JWT 1 h plus a rotating refresh token with reuse detection.
  - httpOnly cookies `ht_access` and `ht_refresh`; same-origin via a Next.js rewrite; CSRF header `X-Requested-With: hantopik`.
  - Endpoints: /me, /me/profile, /me/consents (append-only).
  - require_consents() returns 403 consent_required.
  - Dev outbox.
  - Migration 0002.
- Decisions D-001 to D-010 are recorded.

Workflow (docs/WORKFLOW.md):
- Branch per milestone, named `m/<id>-<slug>`.
- Merge with `--no-ff`.
- pre-push runs `make ci`.
- No `gh` CLI needed.

The product:
- **Core loop:** diagnose → link the error to a verified lesson or structure → mandatory rewrite → unseen transfer test → update the plan.
- **Listening/reading loop:** attempt → check → find the evidence → analyse the trap → save to the bank → retest.
- **Launch scope:** writing (flagship), listening, reading, mock exams, and three knowledge banks (Writing, Listening, Reading). The banks share one bank engine with spaced review timed back from the exam date.
- **NOT** a general Korean-learning app. No vocabulary-card module, no generic "learning materials" CMS, no gamification.

---

## 2. Mahallify as the reference: what to borrow and what not to

Mahallify (github.com/khabibro/Mahallify) is the engineering reference for **structure and discipline**.
It is not a reference for the stack or the business logic.

Borrow:
- **Three deployable apps:** `apps/web`, `apps/admin` and `apps/api`, plus `packages/*`, managed with pnpm workspaces and Turborepo for the JS side.
- **A boundaries table in the architecture doc**, saying what each app or package owns and must not own (Mahallify's ARCHITECTURE.md "Monorepo Boundaries").
- **The admin app as its own Next.js app:**
  - its own port, login page, `(dashboard)` route group, layout, sidebar and top bar;
  - `lib/api.ts`, `lib/auth.ts` and `lib/roles.ts`;
  - `features/<module>/` folders;
  - TanStack Query for server state, Recharts for charts.
- **Facade + focused services for big backend modules:**
  - `admin` is a facade over services such as users, content, reviews, audit, analytics and policy;
  - only the facade is exported.
- **Policy services** for permission and state-transition checks, kept separate from read/command services.
- **Append-only audit logs** written in the same transaction as the action they record.
- **Storage by object key** behind a storage interface (Mahallify uses Cloudflare R2), so media URLs are derived and never stored.
- **Env validation script** per mode, and secret generation scripts.
- **docs/ layout:** architecture/, security/, operations/, domains/, and archive/ for stale material. AGENTS.md stays short and points to the real operating manual.
- **Accessibility tests** with Playwright and axe as a first-class suite.

Do NOT copy:
- NestJS or Prisma. Our API is FastAPI + SQLAlchemy + Alembic (D-001). Do not rewrite it.
- Google-only auth or passwords. We use magic links (D-007). There are no passwords to hash.
- Redis and Socket.IO. Jobs use the Postgres `job` table with SKIP LOCKED. No Redis until a measured need exists and a decision entry approves it.
- The `{success, data, timestamp}` response envelope. We keep plain JSON success bodies and our error shape. Changing either would break web, admin and tests.
- Anything about meetups, trust scores, locations or chat.

---

## 3. Fixed decisions (do not change without a decision entry AND my approval)

- **API**
  - REST under `/api/v1`.
  - user_id always comes from the verified token, never from the request body.
  - Error shape as above.
  - OpenAPI from FastAPI at `/api/docs`. In staging and production it sits behind basic auth.
- **Jobs:** Postgres job table + worker. No Redis, no vector DB, no microservices.
- **Korean NLP:** Kiwi (kiwipiepy). Rule functions are pure.
- **AI**
  - Provider adapter with roles evaluator | verifier | rewrite_check.
  - FakeProvider is the default locally and in CI.
  - The LLM picks a sub_category id. It never writes a lesson link or a grammar explanation.
  - Links resolve only through `error_map`.
- **Content**
  - Every content object has id, version, rights_class, review.status and review.reviewed_by.
  - Draft content is never served when APP_ENV=production.
  - No book text, and no copied official exam text or audio, anywhere in the repo, DB, fixtures or prompts.
  - Versions are immutable. A change creates version n+1.
- **Scores**
  - Bands only. Numeric ranges stay behind the `scores_numeric` flag (off).
  - Every score surface says "AI estimate – not an official TOPIK score".
  - Listening and reading raw scores are objective and may be shown as numbers. Any estimated *grade* is still labelled as an estimate.
- **Privacy**
  - Store only email, profile fields, essays, answers and learning state. No name, phone, birth date or address.
  - Consents are append-only.
  - 18+ self-declared.
  - Export and deletion follow MASTER_PLAN K.

---

## 4. Target monorepo

```
hantopik/
├── apps/
│   ├── web/      Next.js student app (exists)      :3000
│   ├── admin/    Next.js admin dashboard (NEW)     :3001
│   └── api/      FastAPI (exists)                  :8000
├── packages/
│   ├── tsconfig/       shared TS configs
│   ├── eslint-config/  shared flat config
│   ├── types/          TS types GENERATED from the API's OpenAPI (openapi-typescript); never hand-written
│   ├── api-client/     thin typed fetch client on top of packages/types (CSRF header, 401→refresh-once, error parsing)
│   └── ui/             shared primitives only once BOTH apps use them (Button, Input, Dialog, Table, Badge, EmptyState)
├── content/  eval/  infra/ (docker, postgres init, deploy)  scripts/  docs/
├── Makefile  package.json  pnpm-workspace.yaml  turbo.json  docker-compose.yml
```

Rules:
- **Pydantic models are the single source of validation.** TS types are generated from OpenAPI. Do not add a Zod copy of API schemas. Zod is allowed only for client-only forms that have no API schema.
- **The Makefile stays the one entry point.** `make dev`, `make ci` and the granular targets keep working. The root package.json may add `pnpm dev:web`, `dev:admin`, `dev:api`, `lint`, `typecheck`, `test` and `build` as aliases, with Turborepo running the JS tasks.
- **Python stays outside pnpm.** Turbo does not run the API.
- **Each app runs on its own:** `make web`, `make admin`, `make api`.
- **Add a package only when two consumers need it.** No speculative packages.

---

## 5. Backend architecture (apps/api)

Move to domain modules **incrementally**, one module per milestone, without changing behaviour:

```
app/
  core/        config, errors, security, logging (structured JSON, request id)
  db/          base, session, migrations live in alembic/
  modules/
    identity/      auth, sessions, me, consents      (move existing code here first)
    rbac/          roles, permissions, guards
    audit/         append-only audit log
    content/       lessons, structures, items, taxonomy, error_map, anchors, import, versions
    media/         storage interface + listening audio
    writing/       drafts, submissions, evaluation, issues, rewrites, transfer
    practice/      listening and reading attempts, answers, evidence, traps
    mocks/         mock exam definitions, attempts, scoring
    banks/         the shared bank engine (writing/listening/reading entries, spaced review)
    learning/      learner state, plan, Today
    jobs/          job table, worker
    analytics/     read-only aggregations for admin
    admin/         facade over the admin services
    settings/      flags + settings
```

Each module contains:
- `router.py` (thin)
- `schemas.py` (Pydantic)
- `service.py`, or `services/*.py` for large modules
- `repository.py` (all SQL, always scoped by user_id for learner data)
- `models.py` (SQLAlchemy)
- `policies.py` (permission and state checks)

Rules:
- No circular imports. A module may import another module's service, never its repository.
- Transactions wrap the whole operation in the service layer.
- Every operation listed as atomic in MASTER_PLAN J.1 must be atomic.

---

## 6. Identity, roles and permissions

- **One identity system** (magic link, D-007) for both apps.
  - The admin app gets its own host-only cookies through its own Next.js rewrite, so a student session and an admin session never share cookies.
  - Staff sessions have an 8 h absolute maximum.
- **Roles:** `learner`, `support`, `reviewer`, `content_manager`, `admin`, `super_admin`.
  - Migration: widen the `app_user.role` check non-destructively. Existing `reviewer` and `admin` keep their meaning.
  - `super_admin` is assigned only by a CLI command (`make grant-super-admin EMAIL=...`), never through the UI.
- **Permissions are code-defined** (`modules/rbac/permissions.py`, e.g. `users.read`, `users.suspend`, `users.role.change`, `content.read`, `content.edit`, `content.publish`, `reviews.handle`, `media.upload`, `mocks.edit`, `mocks.publish`, `analytics.read`, `audit.read`, `settings.edit`, `ai_ops.read`, `ai_ops.budget`).
  - Role-to-permission mapping lives in code as well, with one mapping table per role.
  - Every admin route declares `require_permission("...")`. No route may lack it; a test enforces this.
- **Support** can view users and handle export/deletion requests. It cannot change roles, publish content or see essay text unless permission `essays.read` is granted. Essay access is audited.
- **Reviewer** handles evaluation reviews and content review. It cannot publish.
- **Content manager** edits and publishes content.
- **Admin** has everything except role management of admins and settings marked sensitive.
- **Super admin** has everything.
- **Suspension:** `app_user.suspended_at` and a reason. Suspended users get 403 `account_suspended` on every authenticated route, and their refresh families are revoked.

---

## 7. Admin dashboard (apps/admin): modules mapped to HanTopik

Design:
- Professional SaaS layout: sidebar, top bar with environment badge (LOCAL / STAGING / PROD), and breadcrumbs.
- Data tables with server-side pagination, sorting and filtering.
- Confirmation dialogs for destructive actions.
- Loading, empty and error states everywhere.
- The visual style is distinct from the student app (denser, neutral). It uses the same token *system* but its own palette.

Every number on every page comes from a real query.
- With no data, show an empty state. Never show placeholder figures.
- Charts show their date range and data source.

1. **Overview**
   - Signups, active learners (7 and 28 days), submissions, rewrite completion rate, transfer pass rate, listening/reading attempts, mock attempts.
   - Job queue health (queued, failed, oldest age), AI spend this month against budget.
   - The current gate metrics: G1 rule precision, G2 precision and QWK, G3 rewrite completion and error-drop. Show these as "not measured yet" until eval runs exist.
2. **Users**
   - Search, filter (role, status, consent state, exam date, signup date), sort, paginate.
   - Detail: profile, consent history (read-only), submissions, attempts, error profile, banks, last active.
   - Suspend or reactivate with a reason. Role change is limited by permission.
   - Export and deletion requests (API-04).
3. **Content (writing):** lessons, writing structures, items Q51–Q54, error taxonomy and error_map, anchors.
   - **Stage A:** read-only browser of content_doc, plus a preview that renders exactly what learners see, version history and diff, content-check status.
   - **Stage B:** authoring. See decision D-011 in section 10.
4. **Listening**
   - Items, answer options, correct answer, transcript, explanation, evidence span, trap type, level and difficulty.
   - Audio upload:
     - Check the MIME type by sniffing the file, not the extension.
     - Size limit 20 MB; record the duration.
     - Allowed: mp3, m4a, wav. Normalise to mp3.
     - rights_class is required.
   - Store files through the media storage interface: local disk in dev; S3-compatible (R2 or similar) once hosting is chosen.
5. **Reading:** passages and items with options, answer, explanation, evidence span, trap type, level and difficulty.
6. **Question bank**
   - ONE item model for all sections: writing Q51–54, listening MCQ, reading MCQ, typed by `section` and `item_type`. No duplicate questions across modules.
   - Search, filter, preview, bulk import (YAML/CSV validated by the same schema as content-check) and export.
7. **Mock exams**
   - Compose from published items, following the TOPIK II PBT structure:
     - Session 1: Listening 50 questions in 60 min, then Writing 4 questions in 50 min.
     - Session 2: Reading 50 questions in 70 min.
   - Set availability; publish and unpublish.
   - A published mock is a **frozen snapshot** of item ids and versions. Editing items never changes past attempts or results.
   - Show the attempts list and per-item statistics (p-value, distractor counts).
8. **Reviews** (HanTopik-specific, required for the G2 and G3 gates)
   - The queue of evaluation reports flagged by learners ("I disagree") or by the verifier.
   - The reviewer sees the essay, the AI issues and the rule findings, and marks each issue correct, incorrect or partially correct, with the right sub_category.
   - These labels feed eval/ precision and QWK.
9. **AI ops**
   - ai_call_log viewer: metadata only, never essay text.
   - Cost by day and role, error rate, latency p95.
   - Budget cap and pause switch (503 budget_paused). Daily evaluation caps (D-002).
10. **Analytics**
    - Date-filtered.
    - Registration trend, engagement (sessions per week), writing band movement per dimension, top error sub_categories and their drop over time, listening/reading accuracy by trap type, bank review adherence, mock score distribution.
11. **Roles and permissions:** view the role-to-permission matrix. Assign roles (admin/super_admin only, audited).
12. **Audit log**
    - Append-only. Enforce it in the database: a trigger rejects UPDATE and DELETE.
    - Filter by actor, action, entity and date.
    - Every admin write creates a row in the same transaction: actor, action, entity type and id, before/after summary (no essay text), request id, and timestamp.
13. **Settings**
    - Flags (existing flag table): scores_numeric, practice_enabled, and so on.
    - Registration open/closed with a pilot cap, maintenance mode, daily limits, AI budget.
    - Sensitive keys need `settings.edit` plus super_admin.

---

## 8. Student app (apps/web)

Keep the existing shell and grow it by feature folder:
`app/` routes, `features/<feature>/`, `components/`, `lib/`.

Features: auth/onboarding (exists), today, write (Q51–54 workspace, feedback, rewrite, transfer), practice
(listening and reading with the evidence/trap loop), mock, banks (writing, listening, reading, with spaced review),
library (lessons and structures, opened from feedback), progress, settings (profile, consents, export, delete).

Rules:
- No admin capability in the student app, ever.
- All authorisation is enforced by the API.
- Use the generated types and the api-client.

---

## 9. Security, testing and docs

Security:
- Server-side authorisation on every route.
- Validate every input with Pydantic.
- Parameterised SQL only.
- Escape any rendered user text (essays are shown as text, never as HTML).
- CSRF header on cookie-authenticated writes.
- Rate limits stored in Postgres (sign-in, evaluation, uploads).
- Strict CORS allow-list.
- Validate uploads as described in 7.4.
- No secrets in `NEXT_PUBLIC_*`.
- Admin app: add `noindex` and serve it on its own host (admin.hantopik.com) once hosting exists.
- Security headers on both apps.

Testing:
- **API:** unit, integration (hantopik_test), and an **authorisation matrix test** that walks every route in the OpenAPI spec × every role and asserts allow or deny against the permission map. It fails if any admin route lacks a permission.
- **Isolation tests:** user A cannot read B's data on any learner route.
- **Web and admin:**
  - vitest for logic.
  - Playwright for flows: student J1–J4; admin login, user suspend, content preview, review queue, mock publish.
  - axe at 360 and 1280 (admin at 1280 and 1024).
- `make ci` runs everything for all three apps, and CI mirrors it.

Docs:
- Add docs/architecture/{system-overview, monorepo-boundaries, backend-modules, admin, database, security}.md and docs/api/overview.md.
- Keep DECISIONS, ROADMAP and WORKFLOW as they are.
- Update docs in the same milestone that changes behaviour.

---

## 10. Milestones: where this fits in the roadmap

The writing loop (P2.x) stays on the critical path. Admin work is interleaved and must not delay it.
Do the milestones in this order, one per session:

| Order | ID | Milestone | Acceptance criteria |
|---|---|---|---|
| 1 | A0 | **Audit + architecture docs** (no code changes) | Inventory of the repo vs this prompt; a gap list; docs/architecture/* drafted; the D-011 proposal written (see below) |
| 2 | A1 | **Monorepo foundation** | pnpm workspace + turbo; packages/tsconfig, eslint-config; packages/types generated from OpenAPI with a CI check that fails if it is stale; packages/api-client; apps/web switched to them with no behaviour change; `make ci` green |
| 3 | P2.1 | Content pipeline (as specified in the playbook) | as in the roadmap |
| 4 | P2.2 | Rule engine core | as in the roadmap |
| 5 | A2 | **RBAC + audit + suspension** (migration 0003) | roles widened; permission map; require_permission; DB trigger blocks audit UPDATE/DELETE; authorisation matrix test; grant-super-admin CLI |
| 6 | A3 | **Admin app shell** | apps/admin on :3001; magic-link login, staff-only (learner → 403 page); sidebar/top bar/env badge; Overview with the metrics that already have data, and the rest marked "not measured yet"; axe clean |
| 7 | A4 | **Admin users module** | list/search/filter/sort/paginate (indexed queries, EXPLAIN shown for the list query); detail; suspend/reactivate; role change; every write audited; e2e |
| 8 | P2.3–P2.4 | Q54 workspace, worker, AI evaluation v0 | as in the roadmap |
| 9 | A5 | **Admin content browser (Stage A)** + item preview | read-only; versions and diff; preview identical to the student render |
| 10 | P2.5–P2.7 | Feedback/rewrite, transfer, Q53 slice | as in the roadmap |
| 11 | A6 | **Reviews + AI ops** | review queue feeding eval labels; ai_call_log viewer; budget pause |
| 12 | A7 | **Content authoring (Stage B)**, only if D-011 is approved | draft → review → publish; creates content_doc version n+1; rights_class required; export to YAML |
| 13 | A8 | **Media storage + listening admin**, after the hosting/storage decision | upload validation tests; storage interface; local + S3-compatible |
| 14 | A9 | **Reading/listening question bank + mock builder** | one item model; bulk import/export; frozen mock snapshots; per-item stats |
| 15 | A10 | **Analytics** | date-filtered, real queries only; each chart has a test against seeded fixture data |

After A0, add the A-milestones to docs/ROADMAP.md with their dependencies.

**D-011 (needs my approval before A7):** where content is authored.
- **Option 1:** keep YAML in git as the source of truth, reviewed by PR. Admin is read/preview only.
- **Option 2:** admin authoring is the source of truth for listening and reading items and mocks, while writing lessons, structures and error_map stay in git.
- **Option 3:** admin authoring for everything, with nightly YAML export to git as a backup.

In A0, write the pros, cons and migration path of each option. Do not choose for me.

---

## 11. Stop and ask before

- Destructive or data-rewriting migrations (anything that drops or rewrites columns holding user data).
- Changing the stack, auth model, job system or response/error shapes.
- Adding Redis, a queue service, a search engine or any paid service.
- Choosing hosting, storage or an email provider (P1.5 is blocked on me).
- Final legal or consent text. Drafts must be marked DRAFT.
- D-011.

---

## 12. Report at the end of each milestone

1. Status: Verified / Verified (local) / In review / Blocked. A milestone counts as Verified only when its AC were run.
2. What changed (files grouped by app/package), and any migrations with their downgrade tested.
3. Results of every check: lint, typecheck, unit, integration, e2e, axe, build. Give real numbers.
4. Deviations from this prompt and why.
5. New dependencies and why each is needed.
6. Security notes (new routes and their permissions).
7. The next milestone. Then stop.

START: Do milestone A0 now.
```
git switch main && git pull --ff-only
```
Then inspect the repo against sections 1–9 and write the docs. Do not change application code in A0.

Addendum to the master prompt (v2.1). It replaces section 8's feature list and extends the section 10 milestone table.
Apply it to the A0 docs and to the ROADMAP milestones you add.

## Student sections (use these names in the navigation)
| Section | Route | What it does |
|---|---|---|
| Today | /today | Bands vs target, top-3 blockers, 2-4 tasks, trend line |
| Writing Lab | /writing | Q51-54 workspace -> feedback -> linked lesson -> mandatory rewrite -> unseen transfer test |
| Listening Lab | /listening | attempt -> check -> find the evidence in the transcript -> analyse the trap -> save to bank -> retest |
| Reading Lab | /reading | attempt -> check -> highlight the evidence in the passage -> analyse the trap -> save to bank -> retest |
| Mock Exams | /mock | full TOPIK II PBT mocks (Session 1: Listening + Writing; Session 2: Reading), timed, scored, with review |
| Knowledge Banks | /banks/writing, /banks/listening, /banks/reading | saved errors, traps and structures with spaced review timed back from the exam date |
| Library | /library | lessons and writing structures |
| Progress | /progress | band movement, error-drop by category, accuracy by trap type, mock history |

- Settings sits in the account menu.
- Rename "Write" to "Writing Lab" and redirect /write to /writing.
- Replace the "Practice" item with Listening Lab and Reading Lab.
- Each new section has its own flag (listening_enabled, reading_enabled, mock_enabled, banks_enabled), off until its milestone is Verified.
- Mobile bottom bar: Today, Writing, Listening, Reading, More. More holds Mock, Banks, Library and Progress.
- Shared engines, no copies:
  - ONE attempt/answer model for listening and reading
  - ONE bank engine (entry, source, review schedule, review result) with three views

## Extra milestones, inserted after A6 (Reviews + AI ops) in the section 10 order
| ID | Milestone | AC |
|---|---|---|
| L0 | Lab navigation | shell shows all sections above, each flagged; /write redirects; axe clean at 360/1280 |
| L1 | Reading Lab v0 (items from content/ YAML via P2.1) | shared attempt model; full loop incl. evidence highlight and trap analysis; 10 draft original items; e2e |
| L2 | Knowledge Banks engine | one engine; Writing bank fed by resolved writing issues, Reading bank by L1; spaced review back from exam_date; Today shows due reviews |
| A8 | Media storage + listening admin | local disk first, S3-compatible after the hosting decision; upload validation tests |
| L3 | Listening Lab v0 | same attempt model plus audio player and transcript evidence; Listening bank; 10 draft original items with original audio; e2e |
| A9 | Question bank + mock builder (admin) | one item model; bulk import/export; frozen mock snapshots; per-item stats |
| L4 | Mock Exams (student) | TOPIK II PBT timing (L 60 min/50 Q -> W 50 min/4 Q; R 70 min/50 Q); autosave; objective L/R scoring; writing labelled as an estimate; results feed banks and Progress |
| A7 | Content authoring (Stage B), only if D-011 is approved | as before |
| A10 | Analytics | as before |

Reading Lab comes before Listening Lab because it needs no audio storage, so the shared attempt model and the bank engine get proven first.
