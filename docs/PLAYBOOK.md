# TOPIK Platform — Build Playbook

> Reference copy from 2026-10-29. Where it conflicts with docs/DECISIONS.md or docs/MASTER_PROMPT.md, those win.
> Known stale parts: 'no repository exists', the writing-only scope ('do not add listening, reading, mocks'),
> and AC-29 (see D-002).

Oct 29, 2026 · @Khabibillo Gulomov

## 1. Current project state

The project is planned but has no code. No repository is connected to this workspace, and none was found under your GitHub account matching "topik". The first milestone is therefore repository creation, not an audit of existing code. This playbook builds on the [Definitive Master Plan](https://claude.ai/artifact/MBVrvgmDdDGyYJLv3BtFpK) without changing its scope, stack or gates.

| What I inspected | Finding |
| --- | --- |
| Definitive Master Plan (rev 30, unchanged since written) | Primary reference: scope C, features D, schema J, roadmap M, gates M.3 |
| Product Specification (Oct 29) | Evidence base; samples §6.3, §7.3, §7.4 become the first content files |
| GitHub repositories you can access | None named topik; none connected to this session |
| This workspace | Only prompt drafts from today; no application code |

### 1.1 Decisions still open that affect implementation

Each is handled by a safe, reversible default so work can start.

| Decision | Default used | Reversible? | Needed by |
| --- | --- | --- | --- |
| Founder constraints (hours, budget) | Solo, 25 h/week, < US$300/month | Yes; only dates move | Before M0 ends |
| Postgres/auth host, API host, AI vendor (O-06) | Coding agent builds against local Docker Postgres and a provider adapter with a fake provider; vendors chosen at M0 | Yes | Before the first staging deploy |
| Character-counting convention (O-09) | Count every character including spaces and punctuation; isolated in one function | Yes | Before G1 |
| Reviewer and raters (O-05) | Content files stay `status: draft`; nothing is shown to learners until reviewed | Yes | Before the pilot |

### 1.2 Deviations from the master plan

| ID | Deviation | Why | Consequence |
| --- | --- | --- | --- |
| DV-01 | Build a thin **vertical slice** of the whole loop (milestone VS) right after the foundation, then widen it, instead of finishing each horizontal layer (M3–M9) in turn | Proves the loop end to end within about 9 weeks and surfaces integration problems early | Same total scope and effort; the order of M3–M9 tasks changes; the gates do not |
| DV-02 | Roadmap milestones renumbered as P1.1…P6.x, with a mapping back to master-plan M-numbers | Smaller, agent-sized steps | The master-plan IDs stay valid via the mapping column |

**Master plan inconsistency DV-03.** AC-29 in the master plan says the 3rd Q54 evaluation of the day is refused, while H.4 sets the pilot cap at 3 per day. This playbook follows H.4: the 4th is refused. Correct AC-29 in the master plan when you next edit it.

### 1.3 Three product tiers (all within the master plan's scope)

| Tier | What it proves | Ends at |
| --- | --- | --- |
| **Technical MVP** (walking skeleton) | One learner can complete the whole loop on 1 Q54 and 1 Q53 item locally and on staging: submit → rules + AI feedback → linked lesson → forced rewrite → unseen transfer → progress update | P2 complete |
| **Pilot-ready product** | The loop works for 25 real learners over 4 weeks, with reviewed content, calibrated bands, analytics and safeguards | Gate G2 |
| **Public-launch product** | Payments, Q51–52, mock, launch content, numeric ranges if G4 passes | Gate G4 |

The Technical MVP may use draft content and fake AI fixtures, but only in development and staging. Learners never see either.

## 2. First-MVP implementation prompt

Paste the block below into your coding agent, together with `docs/MASTER_PLAN.md` and `docs/ROADMAP.md` (exports of the master plan and section 3). It covers the Technical MVP (P1 + P2) and makes the agent do exactly one milestone per session.

The repository did not exist when this was written, so the prompt handles both the empty and the existing case.

```markdown
# TOPIK Coach — Technical MVP implementation (milestones P1.1–P2.7)

## Your role and the source of truth
You are the implementation engineer for topik-coach: a TOPIK II PBT writing coach for Q53 and Q54 built
around one closed loop: diagnose errors -> link each error to a verified lesson or writing structure ->
require a rewrite -> test the skill on an unseen transfer prompt -> update the learner's plan.
Sources of truth, in order: docs/DECISIONS.md (newer decisions win), docs/MASTER_PLAN.md, docs/ROADMAP.md,
docs/TASKS.md. Do not change scope, stack, schema conventions, gates or the error taxonomy. If something
seems wrong, stop and propose a decision entry instead of implementing a workaround.
This is not a general Korean-learning app. Do not add listening, reading, IBT, payments, mocks or Q51-52.

## Step 1 - Inspect before changing anything
1. If the repository is empty or missing: say so, then do milestone P1.1. Do not invent prior work.
2. Otherwise inspect: tree, README, Makefile, package.json/pyproject, lockfiles, docker-compose,
   migrations, tests, CI workflows, .env.example, docs/.
3. Run the existing checks (make lint, make typecheck, make test) and record the real results.
4. Compare with docs/ROADMAP.md: list each milestone P1.1-P2.7 as done (with evidence), partial, or missing.
5. Pick the FIRST milestone whose status is not Verified and whose prerequisites are Verified.
   Implement only that milestone. State which one you picked and why before writing code.

## Fixed technical decisions (do not change)
- Monorepo: apps/web (Next.js App Router, TypeScript, Tailwind, Pretendard font, vitest, Playwright),
  apps/api (Python 3.12, FastAPI, SQLAlchemy 2, Alembic, Pydantic v2, pytest), content/ (YAML + JSON Schema),
  eval/, docs/. Local Postgres 16 via docker-compose. make dev | lint | typecheck | test | content-check.
- Jobs: Postgres `job` table + worker using SELECT ... FOR UPDATE SKIP LOCKED. No Redis, no vector DB,
  no microservices, no new frameworks without a decision entry.
- API: REST under /api/v1, bearer JWT, error shape {"error": {"code", "message", "details"?}}.
- Authorization: every learner query takes user_id from the verified token, never from the request body.
- Korean NLP: Kiwi (kiwipiepy) in apps/api/app/rules. Rule functions are pure and need no DB.
- AI: provider adapter apps/api/app/evaluation/llm/provider.py with roles evaluator | verifier |
  rewrite_check. A FakeProvider returns recorded fixtures and is the default in local and CI.
  The real provider is enabled only by env var AI_PROVIDER and an API key.
- Content: every file has id, version, rights_class, review.status (draft | published), review.reviewed_by.
  Draft content may be used in local and staging only; the API must never serve draft content when
  APP_ENV=production. Never put book text in the repo, DB, fixtures or prompts.
- Links from an error to a lesson or structure resolve ONLY through content/taxonomy/error_map.yaml.
  The LLM chooses a sub_category id; it never writes a link or a grammar explanation.
- Scores: show qualitative bands (low/mid/high per dimension) only. Numeric ranges stay behind the
  `scores_numeric` flag, which is off. Every score surface carries the text
  "AI estimate - not an official TOPIK score".

## Milestones in scope (do ONE per session)
P1.1 Repo scaffold. Monorepo layout, docker-compose (Postgres), Makefile targets, .env.example,
     README with setup steps. AC: a fresh clone reaches `make dev` with API /health = 200 and web home page
     in < 5 min; `make test` runs (even if few tests).
P1.2 API skeleton + DB. Settings, DB session, Alembic 0001 with app_user, event, flag (schema per
     MASTER_PLAN J.1), GET /api/v1/health. AC: migration upgrade and downgrade both work; health
     integration test passes against Postgres.
P1.3 Web skeleton. Tailwind tokens (neutral palette, one accent), Pretendard, Korean line-height 1.7,
     base layout with 5 destinations (Today, Write, Library, Practice [hidden by flag], Progress).
     AC: renders at 360/768/1280 px; axe finds no serious issues on the shell.
P1.4 CI. GitHub Actions: lint, typecheck, unit, integration with a Postgres service, content-check.
     AC: a deliberate type error fails CI; a clean branch passes.
P1.5 Staging deploy + Sentry. Deploy config for the chosen hosts (read docs/DECISIONS.md; if hosts are
     not chosen, write deploy-ready Dockerfiles and stop, reporting the blocker). AC: merge to main deploys;
     a test exception appears in Sentry.
P1.6 Landing + waitlist. Public page, 3 price variants assigned by cookie, waitlist form
     (email, country, target score, exam date) -> POST /api/v1/waitlist -> event row. AC: invalid email
     returns 422; variant recorded on the event; works at 360 px.
P1.7 Auth, profile, consent, shell. Magic-link sign-in (15-min single-use links), JWT verification,
     learner_profile and consent tables, GET /me, PUT /me/profile, POST /me/consents, 18+ checkbox,
     onboarding steps profile + consent. AC: submitting without ai_processing_overseas consent returns
     403 consent_required; user A cannot read user B's profile (test); expired link shows a resend state.
P2.1 Content pipeline (minimal). JSON Schemas for lesson, structure, item, taxonomy; content-check
     (schema, id uniqueness, error_map link integrity, rights_class, review fields, model-answer
     character counts); importer into content_doc / item_index / error_map (idempotent, versioned);
     GET /lessons/{id}, GET /structures/{id}, GET /items/{id}. Seed files: lesson G7-gi-ttaemune,
     structure F2 and D1+M1+M2, items: 1 Q54 practice + 1 Q54 transfer (family F2), 1 Q53 practice +
     1 Q53 transfer (D1), all status: draft, rights_class: original, written from the specification
     samples. AC: CI fails when rights_class is missing or an error_map link points to a missing id;
     importing twice changes nothing; editing a file creates version n+1.
P2.2 Rule engine core. Character counter (single function, convention configurable), written-register
     check (polite/formal endings, 저/제, spoken lexicon list), prompt-copy detector (character 5-grams),
     paragraph count vs sub-questions. AC: >= 0.98 precision on a 100-sentence register fixture set you
     create with clear correct/incorrect labels (mark it 'founder-unreviewed'); counter matches the web
     counter on 50 shared fixture strings.
P2.3 Q54 workspace + submission + worker (rules-only). draft, submission, job, seen_item tables;
     PUT /drafts/{item_id} autosave; POST /submissions (idempotency key, consent check, 422 too_short);
     worker with retries (10s, 60s, 300s) and crash safety; rules-only evaluation stored with
     report_kind='rules_only'; GET /submissions/{id} polling. UI: prompt panel, sub-question mapper,
     outline box, IME-safe textarea (no autocorrect), counter with 600/700 marks, optional timer,
     loading / error / retry / offline-draft states. AC: duplicate POST with the same key creates one
     submission; killing the worker mid-job yields exactly one evaluation after restart; reload keeps the draft.
P2.4 AI evaluation v0. Pydantic contracts Issue / EvalReport (MASTER_PLAN H.3); evaluator and verifier
     prompts in apps/api/prompts/*_v1.md with rule findings passed as facts and the essay inside <essay>
     tags as data; schema validation with one retry then rules-only fallback; verifier drops rejected
     spans; corrections that fail the rule engine are dropped; links resolved from error_map; top-3
     ranking; bands from the evaluator; ai_call_log (model, prompt version, tokens, latency, cost, ok).
     AC: 100% of stored reports validate; malformed-JSON and injection fixtures fall back or are ignored
     correctly; a run with the real provider (if a key is present) is recorded in the report; otherwise say
     it was not run.
P2.5 Feedback + linked lesson + mandatory rewrite. Feedback view (bands, highlighted text, top-3 issues,
     collapsed other notes); issue sheet with the learner's sentence, correction, and "Learn this" opening
     the linked lesson component inside the sheet; rewrite mode on the span; POST /submissions/{id}/rewrites
     -> recheck job on changed spans only; POST /issues/{id}/disagree; the session cannot close until every
     severity >= 2 issue is fixed or disagreed. AC: every severity >= 2 issue has a working link or is shown
     as 'no lesson yet' and logged; keyboard-only completion works; recheck p95 < 10 s with FakeProvider.
P2.6 Transfer + learning state + minimal Today/Progress. error_profile (EWMA alpha 0.35), mastery levels,
     transfer_test scheduling 3-7 days after an intervention (allow a dev-only time override), unseen-item
     selection via seen_item, pass rule (MASTER_PLAN F.4), GET /today (pending rewrites first, then due
     transfer, then top-category tasks), GET /progress (category trend + transfer results).
     AC: a scripted learner run (fixtures) shows rate_before/rate_after stored and the Today order is
     deterministic for the same state; a seen item is never chosen as a transfer.
P2.7 Q53 slice. SVG chart from item chart JSON, essential-figure picker, 200/300 counter, Q53 number and
     year extraction compared with chart JSON, essential-figure coverage, same feedback/rewrite/transfer
     flow. AC: 0 false 'wrong number' flags on the seed items' model answers; a seeded wrong number is caught.
Technical MVP is complete when P2.7 is Verified and a recorded walkthrough of the full loop for both
items exists (Playwright trace or screen recording) on staging.

## Quality rules for every milestone
- Real behaviour only: no hardcoded success states, no fake data in production paths, no invented answer
  keys, no AI feedback the pipeline did not produce. Fixtures live under tests/ or are clearly flagged dev-only.
- Every screen you touch has loading, empty, error, retry and validation states.
- Add migrations (forward + downgrade), seed data, tests and .env.example entries for anything new.
- Accessibility: labels, focus order, icon+text (never colour alone), lang="ko" on Korean text.
- Observability: structured logs with request id; Sentry capture on unhandled errors; no essay text in logs.
- No new dependency unless necessary; justify each in the report. No unrelated refactors.

## Verify
Run make lint, make typecheck, make test, make content-check (and Playwright for UI milestones; the web
build for web milestones). Report the actual summary of each command. If a command cannot run, report it
as NOT RUN with the reason. Never write that tests pass unless you saw them pass.

## Finish and stop
Update docs/TASKS.md: set the milestone to "Implemented - not verified" (the founder or CI evidence moves
it to Verified), add discovered issues and follow-ups. Then report:
1. Milestone ID and what now works (from a user's point of view).
2. Files changed (grouped by app).
3. Commands run and their real results; anything NOT RUN.
4. Decisions made and whether they need a DECISIONS.md entry.
5. Known limitations and risks.
6. The next milestone and whether its prerequisites are met.
Stop at the milestone boundary. Do not begin the next milestone in this session.
```

## 3. Complete platform roadmap

There are 51 milestones in 8 phases. The pilot gate G2 follows about 61 solo person-days of work, roughly 20 weeks at 25 h/week. That figure is an estimate carried over from the master plan, which still applies.

The Technical MVP ends at P2.7, about 29 pd or 9 weeks in. Everything after P2 widens the same loop; nothing replaces it.

### 3.1 Release gates

Targets are hypotheses until measured. The "Measured" column is filled only from evidence, never from expectation.

| Gate | When | Condition (target) | Measured | Decision |
| --- | --- | --- | --- | --- |
| G1 | After P3.1 | Register precision ≥ 0.98; 0 false number flags on item answer keys | — | — |
| G2 Pilot | After P4.6 | AI flag precision (severity ≥ 2) ≥ 0.85; primary-cause accuracy ≥ 0.80; AI–rater QWK within 0.10 of rater–rater (else bands only); all P0 acceptance criteria green; restore drill passed; consents reviewed; budget guard on | — | — |
| G3 Go/no-go | End of pilot (P5.2) | Rewrite completion ≥ 60%; median drop in each learner's top-3 error categories on unseen transfer prompts ≥ 30% **and** larger than in untreated categories; ≥ 30% would renew at the test price | — | — |
| G4 Public | After P6.5 | QWK within 0.05 of rater–rater for numeric ranges (else bands stay); precision ≥ 0.90; legal checklist closed; payments and refunds tested | — | — |

A failed gate stops the next phase. G3 failing means redesigning the loop (P2.5–P2.6 logic), not adding features.

### 3.2 Implementation order

1. **Critical path:** P0.1 → P1.1 → P1.2 → P1.4 → P1.7 → P2.3 → P2.4 → P2.5 → P2.6 → P2.7 → P3.2 → P3.3 → P4.2 → G2 → P5 → G3 → P6 → G4.
2. **Parallel with the critical path:**
   - P1.3 alongside P1.2.
   - P2.1 and P2.2 alongside P1.7.
   - P3.4–P3.6 alongside P3.2–P3.3.
   - P4.3–P4.4 alongside P4.2.
3. **Human tracks, running from week 1:** content authoring and review (feeds P4.1), and calibration essays and rating (feeds P4.2).

&#91;embedded content: Technical MVP dependency chain · P1.1–P2.7\]

Only the staging and content/rules boxes sit off the main line; every other step waits for the one before it. Dates for all phases are in the master plan's roadmap timeline (M).

### 3.3 Milestone tracker and task log

This table is the single status record. Set a row's status only from an implementation report plus evidence (section 5.3). Priority: **P0** = required for the MVP or pilot, **P1** = high value but not blocking, **P2** = later. Estimates are in solo person-days (pd = 8 h) and are estimates, not promises.

| ID | Milestone | Master plan | Depends on | Pri | Est (pd) | Status |
| --- | --- | --- | --- | --- | --- | --- |
| P0.1 | Founder constraints and vendor choices recorded | M0, O-06 | — | P0 | 1.5 | Ready |
| P0.2 | Reviewer and 2 raters recruited; rater guide v1 | M0, O-05 | — | P0 | 1.5 | Ready |
| P0.3 | Privacy notice and consent texts drafted; legal slot booked | M0, K | — | P1 | 1 | Not started |
| P1.1 | Repo scaffold | M1.1 | — | P0 | 1 | Ready |
| P1.2 | API skeleton, DB, migration 0001 | M1.2 | P1.1 | P0 | 1 | Not started |
| P1.3 | Web skeleton, tokens, 5-destination shell | M1.3 | P1.1 | P0 | 1 | Not started |
| P1.4 | CI pipeline | M1.4 | P1.2, P1.3 | P0 | 0.5 | Not started |
| P1.5 | Staging deploy + Sentry | M1.5 | P1.4, P0.1 | P0 | 1 | Not started |
| P1.6 | Landing page + waitlist (V-01) | M1.6 | P1.5 | P0 | 1 | Not started |
| P1.7 | Auth, profile, consent, shell | M2 | P1.4 | P0 | 3.5 | Not started |
| P2.1 | Content pipeline (minimal) + 4 draft files | M3 | P1.2 | P0 | 2.5 | Not started |
| P2.2 | Rule engine core | M4 (part) | P1.2 | P0 | 2.5 | Not started |
| P2.3 | Q54 workspace, submissions, worker (rules-only) | M5 | P1.7, P2.1, P2.2 | P0 | 3 | Not started |
| P2.4 | AI evaluation v0 (evaluator + verifier, fallback) | M6 (part) | P2.3 | P0 | 3 | Not started |
| P2.5 | Feedback, linked lesson sheet, mandatory rewrite | M7 | P2.4 | P0 | 2.5 | Not started |
| P2.6 | Transfer test, learning state, minimal Today/Progress | M9 (part) | P2.5 | P0 | 1.5 | Not started |
| P2.7 | Q53 slice (chart, figures, number check) | M4/M5 (part) | P2.6 | P0 | 1 | Not started |
| P3.1 | Rule engine complete + test sets → G1 | M4 | P2.7 | P0 | 2.5 | Not started |
| P3.2 | Evaluation complete: score samples, bands, caps, budget guard | M6 | P2.7 | P0 | 3 | Not started |
| P3.3 | Eval harness + CI eval-smoke | M6.8–6.9 | P3.2 | P0 | 3 | Not started |
| P3.4 | Grammar lessons UI + inline checks | M8.1 | P2.5 | P0 | 2 | Not started |
| P3.5 | Structures search, card, recall mode | M8.2–8.3 | P2.1 | P0 | 2.5 | Not started |
| P3.6 | Error notebook + spaced review | M8.4–8.5 | P2.6 | P0 | 2.5 | Not started |
| P3.7 | Scheduler complete + diagnostic onboarding | M9 | P3.6 | P0 | 3 | Not started |
| P3.8 | Progress page, exam mode, return-after-absence | M9.6–9.7 | P3.7 | P1 | 1.5 | Not started |
| P3.9 | Admin: content preview, flagged reports, usage | M3.5, API-22 | P3.2 | P1 | 1.5 | Not started |
| P3.10 | Analytics events + metric SQL | M10.3 | P3.7 | P0 | 1.5 | Not started |
| P3.11 | Practice modes + saved items | F-22, F-18 | P3.5 | P1 | 1 | Not started |
| P4.1 | Pilot content reviewed and published | M10.1 | P2.1, P0.2 | P0 | 1 + reviewer hours | Not started |
| P4.2 | Calibration set, full eval, G2 report | M10.2 | P3.3, P0.2 | P0 | 2 | Not started |
| P4.3 | Security and privacy pass, export/delete, authz complete | M10.4 | P3.7 | P0 | 1.5 | Not started |
| P4.4 | Accessibility and responsive pass | M10.6 | P3.8 | P0 | 1 | Not started |
| P4.5 | Production deploy, monitoring, backup drill, load test, runbook | M10.5, 10.7, 10.9 | P4.3 | P0 | 1.5 | Not started |
| P4.6 | Pilot operations prep → G2 | M10.8 | P1.6, P4.5 | P0 | 1 | Not started |
| P5.1 | Pilot run (5 weeks, 25 learners) | M11 | G2 | P0 | 5 | Not started |
| P5.2 | G3 analysis and decision | M11 | P5.1 | P0 | 1 | Not started |
| P6.1 | Payments and tiers | F-21, O-04 | G3 | P0 | 3 | Not started |
| P6.2 | Q51–52 trainer | F-19 | G3 | P1 | 3 | Not started |
| P6.3 | PBT writing mock | F-20 | P6.2 | P1 | 2 | Not started |
| P6.4 | Launch content + 600-essay calibration | M12 | G3 | P0 | 2 | Not started |
| P6.5 | Legal closure | O-07 | — | P0 | 1 | Not started |
| P6.6 | Public launch → G4 | M12 | P6.1, P6.4, P6.5 | P0 | 1 | Not started |
| P7.1 | Korean GEC model as second signal | Q.1 | Data trigger | P2 | — | Deferred |
| P7.2 | Learner-model upgrade (fitted parameters, BKT trial) | Q.1 | Pilot data | P2 | — | Deferred |
| P7.3 | Second explanation language | Q.1 | Waitlist data | P2 | — | Deferred |
| P7.4 | Expert-review add-on | Q.1 | Demand | P2 | — | Deferred |
| P7.5 | IBT writing | Q.2 | O-01 | P2 | — | Deferred |
| P7.6 | Reading Lab | Q.2 | Writing metrics stable for 2 cohorts | P2 | — | Deferred |
| P7.7 | Listening Lab | Q.2 | P7.6 | P2 | — | Deferred |
| P7.8 | Full PBT/IBT mocks | Q.2 | P7.5–P7.7 | P2 | — | Deferred |
| P7.9 | Schools (R3) | Q.2 | Demand | P2 | — | Deferred |

**Prioritized backlog.** The tracker's P0 rows, top to bottom, are the backlog in build order. P1 rows are pulled in only when their dependencies are Verified and no P0 row is Ready. P2 rows wait for their trigger.

### 3.4 Milestone cards: phases P0–P2

The definition of done is the same for every milestone:

- Its acceptance criteria are met, with evidence.
- Automated tests for it run green in CI.
- Migrations are reversible.
- No draft content or fixtures are reachable in production.
- `docs/TASKS.md` and this tracker are updated.
- The status reaches Verified only through section 5.3.

For P1.1–P2.7, the full acceptance criteria are the ones written in the section 2 prompt. The cards add only what the prompt does not say.

**P0.1 Founder constraints and vendors**

- **Goal:** fix the inputs that set dates and costs.
- **Tasks:** compare 2 options each for Postgres/auth host, API host and AI vendor on price, data region and no-training terms; write the choices into `docs/DECISIONS.md`.
- **Acceptance:** every vendor row has a price, a region and the date checked.
- **Risk:** wrong vendor. **Rollback:** the provider adapter and env config make a switch cheap.
- **Effort:** 1.5 pd.
- **Unblocks:** P1.5.

**P0.2 Experts**

- **Goal:** start the human tracks that gate G2.
- **Tasks:**
  - Post openings to 3 institutes and 2 teacher communities.
  - Write the rater guide from the official rubric.
  - Set the NDA and rates (O-05).
- **Acceptance:** 1 reviewer and 2 raters confirmed in writing.
- **Risk:** nobody found. **Mitigation:** pay per item, widen channels.
- **Effort:** 1.5 pd.
- **Unblocks:** P4.1, P4.2.

**P0.3 Legal drafts**

- **Tasks:** privacy notice, consent texts (terms, overseas AI processing, research use), and a booked review slot.
- **Acceptance:** drafts exist in `docs/legal/`.
- **Effort:** 1 pd.
- **Unblocks:** P4.3 and G2 consent review.

**P1.1–P1.4 Foundation**

- **Value:** every later milestone builds on this.
- **Frontend:** Next.js shell, tokens, layout.
- **Backend:** FastAPI, settings, health.
- **Database:** Alembic 0001 (`app_user`, `event`, `flag`).
- **Observability:** structured logs with request id.
- **Tests:** health integration test; CI fails on a type error.
- **Out of scope:** product screens, auth.
- **Risk:** tooling yak-shaving. **Mitigation:** standard templates only.
- **Effort:** 3.5 pd.
- **Unblocks:** P1.5, P1.7, P2.1, P2.2.

**P1.5–P1.6 Staging and landing**

- **Value:** a live URL and the V-01 demand test running early.
- **Frontend:** landing page with 3 price variants.
- **Backend:** `POST /waitlist` writes an event row.
- **Observability:** Sentry on web and API.
- **Privacy:** the waitlist stores email, country, target and exam date only.
- **Tests:** waitlist validation unit test; Playwright smoke test.
- **Rollback:** redeploy the previous image.
- **Effort:** 2 pd.
- **Unblocks:** P4.6 (pilot recruitment).

**P1.7 Auth, profile, consent**

- **Value:** a lawful basis for processing essays.
- **Frontend:** sign-in, the profile and consent onboarding steps, an empty Today.
- **Backend:** magic link, JWT dependency, API-01 to API-03.
- **Database:** `learner_profile`, `consent`.
- **Security:** single-use 15-minute links; rate-limited sign-in; authz test skeleton.
- **Accessibility:** forms with labels and errors announced.
- **Tests:** consent-required test, cross-user test, E2E sign-up.
- **Risk:** auth provider lock-in. **Mitigation:** JWT verification isolated in one module.
- **Effort:** 3.5 pd.
- **Unblocks:** P2.3.

**P2.1 Content pipeline (minimal)**

- **Value:** reviewed, versioned, rights-tracked content from day one.
- **Content:** 4 draft files written from the Spec samples (lesson G7, structures F2 and D1+M1+M2, 4 items) and `error_map.yaml` covering G7/G8 plus structure causes.
- **Database:** `content_doc`, `item_index`, `error_map`.
- **Tests:** good and bad schema fixtures; importer idempotency.
- **Out of scope:** admin preview (P3.9).
- **Rollback:** content versions are immutable, so mark the previous version current.
- **Effort:** 2.5 pd.

**P2.2 Rule engine core**

- **Value:** exact, cheap, explainable checks before any LLM call.
- **Tasks:** counter, register, copying, paragraph count.
- **Assessment:** the counting convention is isolated in one function for the O-09 decision.
- **Tests:** table-driven tests; shared counter fixtures with the web app.
- **Risk:** false register flags. **Mitigation:** uncertain rules emit low-severity "possible" findings.
- **Effort:** 2.5 pd.

**P2.3 Q54 workspace and worker**

- **Value:** learners can write and submit, with drafts never lost.
- **Frontend:** workspace components (E.3 in the master plan) with offline-draft and retry states.
- **Backend:** API-09 to API-11, worker.
- **Database:** `draft`, `submission`, `job`, `seen_item`.
- **Observability:** job duration and failure metrics in logs.
- **Tests:** idempotency, worker crash and retry, E2E submit; IME manual check on macOS, Windows and Android.
- **Effort:** 3 pd.

**P2.4 AI evaluation v0**

- **Value:** judgement where rules cannot decide.
- **AI:** evaluator and verifier prompts v1, contracts, fallback, `ai_call_log`.
- **Security:** essay delimited as data; schema-locked output; 1,500-character cap.
- **Tests:** contract tests with malformed output; injection fixtures; FakeProvider in CI.
- **Out of scope:** score samples and calibration (P3.2), caps (P3.2).
- **Risk:** low precision. **Mitigation:** the verifier pass and per-category suppression.
- **Effort:** 3 pd.

**P2.5 Feedback and mandatory rewrite**

- **Value:** the differentiator: error → lesson → rewrite.
- **Frontend:** feedback view and issue sheet with the lesson component inline.
- **Backend:** API-12, API-13, recheck job.
- **Database:** `evaluation`, `error_instance` (resolution, resolved\_by).
- **Accessibility:** keyboard-only loop; screen-reader announcement when feedback is ready.
- **Tests:** E2E J7 and J8 with fixtures.
- **Effort:** 2.5 pd.

**P2.6 Transfer and learning state**

- **Value:** measures learning rather than editing.
- **Backend:** `on_evaluation` updates, pure `next_tasks()`, API-06, API-20.
- **Database:** `error_profile`, `mastery`, `transfer_test`.
- **Tests:** determinism property test; unseen-item test; scripted learner run.
- **Effort:** 1.5 pd.

**P2.7 Q53 slice**

- **Value:** Q53 is 30 points with checkable failures.
- **Frontend:** SVG chart and figure picker.
- **Assessment:** deterministic number and year checks against chart JSON.
- **Tests:** model answers produce 0 false flags; seeded wrong numbers are caught.
- **Deliverable:** a recorded full-loop walkthrough on staging, which closes the **Technical MVP**.
- **Effort:** 1 pd.
- **Unblocks:** P3.x.

### 3.5 Milestone cards: phases P3–P4 (pilot-ready product)

**P3.1 Rule engine complete → G1**

- **Scope:** particle-drop heuristics, Q53 direction words, opinion words in Q53, verbatim frame reuse across 3 essays.
- **Test sets:** a 200-sentence register set and a Q53 wrong-number set.
- **Acceptance (G1):** precision ≥ 0.98; 0 false number flags.
- **Rollback:** a failing rule ships as a "possible" note only.
- **Effort:** 2.5 pd.
- **Unblocks:** G1.

**P3.2 Evaluation complete**

- **Scope:**
  - 2 extra score-only samples.
  - Band rules and the low-confidence flag.
  - Calibration code behind `scores_numeric` (off).
  - Usage caps: 3 Q54 / 5 Q53 per day.
  - Monthly budget stop with an admin alert.
  - Cost per call in `ai_call_log`.
- **Database:** `usage_counter`; `flag` rows `budget_usd`, `caps`.
- **Acceptance:**
  - The 4th Q54 of the day returns 429 `daily_limit`.
  - At 90% of budget, evaluations queue and an alert fires.
- **Tests:** cost-guard integration tests.
- **Effort:** 3 pd.

**P3.3 Eval harness**

- **Scope:** `eval/runner.py` computes QWK, precision/recall, cause accuracy, repeat consistency, hard cases and schema validity. Reports are written to `eval/reports/`. CI smoke (30 essays) runs on `prompts/` or provider changes; a live smoke runs nightly.
- **Data:** datasets stay out of the public repo (private bucket or git-lfs in a private repo).
- **Acceptance:** a full report on whatever rated essays exist; a merge is blocked if precision drops by more than 0.02.
- **Effort:** 3 pd.
- **Unblocks:** P4.2.

**P3.4 Grammar lessons**

- **Frontend:** a 12-component accordion and inline checks (API-15), scrolled to the component an issue cites.
- **Content:** lessons render only when `published`, outside local and staging.
- **Acceptance:** an unpublished lesson returns 404 in production config.
- **Effort:** 2 pd.

**P3.5 Structures library**

- **Frontend:** search with all 7 filters, the structure card, recall mode.
- **Backend:** API-16, API-17; recall scored by step-match rules.
- **Acceptance:** each filter returns the correct cards on fixtures; the model answer stays hidden until an attempt is submitted.
- **Effort:** 2.5 pd.

**P3.6 Error notebook and spaced review**

- **Backend:** review items are generated from `fixed` error instances (cloze over the learner's own corrected sentence); half-life update; no review due after the exam date; returning learners get at most 10 reviews.
- **Database:** `review_item`.
- **Tests:** half-life property tests; exam-date cap test.
- **Effort:** 2.5 pd.

**P3.7 Scheduler and diagnostic**

- **Scope:** full `next_tasks()` (rewrites → due transfer → capped reviews → top categories); the intervention ladder; P2 unlock; the diagnostic steps for Q53 and the Q54 paragraph, with the plan page; cold-start priors.
- **Acceptance:**
  - A replay of the Spec §8.7 worked example produces the documented recommendation shift.
  - The same state always gives the same plan.
- **Effort:** 3 pd.

**P3.8 Progress, exam mode, absence rules**

- **Scope:** progress trends and transfer table; exam mode below 3 weeks to the exam; welcome-back flow.
- **Priority:** P1; it can be cut to a single table (master plan cut list).
- **Effort:** 1.5 pd.

**P3.9 Admin**

- **Scope:** content preview for review PRs, flagged and disagreed issues, usage and cost; the reviewer role.
- **Security:** role checks on every admin route; covered by authz tests.
- **Effort:** 1.5 pd.

**P3.10 Analytics**

- **Scope:** the event allow-list (master plan L.2); server-side events for evaluation, resolution and transfer; SQL for every L.1 metric.
- **Acceptance:** every metric returns a value on seed data (AC-28).
- **Effort:** 1.5 pd.

**P3.11 Practice modes and saved items**

- **Scope:** paragraph-only and faded-essay modes; saving to the Bank.
- **Priority:** P1; first on the cut list.
- **Effort:** 1 pd.

**P4.1 Pilot content (human track)**

- **Content:** 12 lessons, 8 structures, 20 Q53 and 15 Q54 items, all `published` with `reviewed_by`.
- **Acceptance:** `content-check` passes in production mode; transfer pool ≥ 4 items per type per learner.
- **Effort:** 1 pd of founder time plus about 72 h of reviewer time.

**P4.2 Calibration and G2 evaluation**

- **Data:** about 50 paid writers produce 100 essays; each is scored by 2 raters; 60 get span annotation.
- **Tasks:** fit and check bands; run the full eval; write the G2 report with real numbers.
- **Acceptance:** H.5 pilot targets met, or failing categories suppressed and documented.
- **Risk:** raters disagree with each other (QWK < 0.6). **Mitigation:** retrain the raters first.
- **Effort:** 2 pd.

**P4.3 Security and privacy**

- **Scope:** the authz suite is generated over every learner route; export and delete (API-04) work end to end; dependency audit; rate limits; consent texts are the reviewed versions.
- **Acceptance:** a deletion removes all learner rows within the documented window.
- **Effort:** 1.5 pd.

**P4.4 Accessibility and responsive**

- **Scope:** axe clean on all screens; a manual NVDA or VoiceOver pass over J1–J13; screenshots at 360, 768 and 1280 px.
- **Effort:** 1 pd.

**P4.5 Production and operations**

- **Scope:** production environment; manual promotion from staging; post-deploy smoke test; backup restore drill; k6 load test with 25 concurrent submissions; `RUNBOOK.md`; alerts on error rate, queue depth and budget.
- **Rollback:** redeploy the previous image; migrations are forward-compatible.
- **Effort:** 1.5 pd.

**P4.6 Pilot preparation → G2**

- **Scope:** recruit 25 learners from the waitlist (exam within 10 weeks); a refundable payment link; onboarding email; support channel; usability-session script.
- **Acceptance:** all G2 conditions recorded in the gate table with evidence links.
- **Effort:** 1 pd.

### 3.6 Milestone cards: phases P5–P7

**P5.1 Pilot run**

- **Duration:** 5 calendar weeks, 25 learners.
- **Operations:**
  - 5 usability sessions in week 1.
  - Daily check of disagree rate, failures and cost.
  - Weekly 10% expert sample of reports.
  - Blinded pre/post rating in week 4.
  - Exit survey (Van Westendorp + renewal question).
- **Rule:** bug fixes only; every change logged in `TASKS.md` with the reason.
- **Risk:** a serious feedback error. **Rollback:** suppress the category by flag the same day.
- **Effort:** about 1 pd per week.

**P5.2 G3 decision**

- **Analysis:** compute the G3 metrics from the event and transfer tables, with confidence intervals; compare treated with untreated categories; interview 5 learners who did not finish rewrites.
- **Deliverable:** `docs/G3_report.md` with measured values and a go / revise / stop decision.
- **Effort:** 1 pd.

**P6.1 Payments**

- **Prerequisite:** a merchant-of-record or payment provider confirmed for a Korea-based seller (O-04).
- **Scope:** Exam Pass and monthly tiers; webhooks that set an entitlement; refunds; usage tiers attached to caps.
- **Database:** `subscription`, `entitlement` (new; first time billing tables exist).
- **Tests:** webhook signature, idempotency, refund path.
- **Effort:** 3 pd.

**P6.2 Q51–52 trainer**

- **Scope:** a blank-function step; rules for one sentence only, ending style and no copying; acceptable-answer variants; 80 reviewed items.
- **Effort:** 3 pd.

**P6.3 PBT writing mock**

- **Scope:** a timed 50-minute Q51–54 set; feedback only at the end; the "AI estimate" label.
- **Effort:** 2 pd.

**P6.4 Launch content and 600-essay calibration**

- **Content:** 30 lessons, 11 structures, 60 Q53, 40 Q54, 80 Q51–52.
- **Assessment:** 600 double-scored essays. Turn `scores_numeric` on only if the G4 QWK target passes.
- **Effort:** 2 pd plus about 250 expert hours.

**P6.5 Legal closure**

- **Scope:** entity, PIPA cross-border wording, terms covering "AI estimate", refund rules (O-07).
- **Effort:** 1 pd plus counsel.

**P6.6 Launch → G4**

- **Scope:** status page, runbook updated, launch checklist, pricing live.
- **Effort:** 1 pd.

**P7.x Post-launch.** Each item starts only when its trigger in the tracker is met, then gets its own cards through the section 4 template:

- **Data-triggered (master plan Q.1):** P7.1–P7.4.
- **Sequenced expansions (Q.2):** P7.5–P7.9. Each new skill area gets its own calibration and gates and may not weaken the writing gates.

### 3.7 How each platform section improves over time

| Section | Technical MVP (P2) | Pilot (G2) | Public launch (G4) | Later (P7) |
| --- | --- | --- | --- | --- |
| Writing Lab | Q54 + Q53, one item each, full loop | 35 items, paragraph and faded modes | + Q51–52, PBT mock | IBT writing (P7.5) |
| Rule engine | Counter, register, copying, Q53 numbers | G1-grade precision, full test sets | Manuscript (원고지) mode (Could) | Expanded lexicon from disagree data |
| AI feedback | Evaluator + verifier, fallback, links | Score samples, bands, caps, eval harness, G2 report | Numeric ranges if G4 passes | GEC model (P7.1) |
| Grammar for Writing | 1 draft lesson | 12 reviewed P1 lessons | 30 lessons, P2 upgrades | P3 advanced set; second language |
| Writing Structures | F2, D1+M1+M2 drafts | 8 units with recall mode | 11 units | F4/F7 once validated on past papers |
| Bank and review | — | Notebook + spaced review | Saved items, adaptation drills | Personal phrase bank analytics |
| Scheduler and learner model | Minimal Today order, transfer rule | Full rules, diagnostic, exam mode | Tuned parameters from pilot | Fitted or BKT model (P7.2) |
| Progress | Category trend, transfer results | Full progress page | Export (Could) | Teacher view (P7.9) |
| Platform and operations | Local + staging | Production, monitoring, runbook | Payments, status page | Scale the worker; analytics warehouse if needed |

## 4. Section prompt-generation template

When you ask for work on any part of the platform, I resolve the request to tracker rows, check their prerequisites, and fill the template below. You get one prompt per milestone. Large requests are split into sequential prompts, and a prerequisite is included only when it is not yet Verified.

### 4.1 How a request is resolved

| You say | Resolves to | Prerequisites checked |
| --- | --- | --- |
| "Build the authentication section" | P1.7 | P1.4 |
| "Implement Q53 practice" | P2.7 (slice), then P3.1 Q53 rules, P4.1 Q53 items | P2.6 |
| "Work on the AI feedback engine" | P2.4 → P3.2 → P3.3, whichever is first not Verified | P2.3 |
| "Improve the writing structure library" | P3.5, then P3.11; content work → P4.1 | P2.1 |
| "Implement spaced review" | P3.6 | P2.6 |
| "Prepare the paid pilot" | P4.3 → P4.6, plus a G2 readiness check | P3.x Verified, P4.1–P4.2 |
| "Continue with the next task" | First P0 row that is Ready, or the first Not started row whose dependencies are all Verified | Tracker |
| Anything not in the tracker | A proposed new row (scope, priority, dependencies) for you to accept before any prompt | Master plan scope C.2 |

**Rules for generating a prompt:**

1. If the target's prerequisites are not Verified, the first prompt is the earliest unmet prerequisite, and I say so.
2. A prompt is split when the work spans more than one tracker row or more than about 3 pd. Each part gets its own acceptance criteria and stopping point.
3. I never generate prompts for future features you did not ask for.
4. If repository access is available, I inspect it first and name real files. If not, the prompt tells the agent to inspect and lists what is unknown.

### 4.2 Template (filled per request)

```markdown
# TOPIK Coach - {{MILESTONE_ID}} {{MILESTONE_NAME}}  ({{PRIORITY}}, est. {{PD}} pd)

## Context (self-contained)
topik-coach is a TOPIK II PBT writing coach for Q53/Q54 built on one loop: diagnose errors -> link to a
verified lesson or structure -> mandatory rewrite -> unseen transfer test -> update the plan.
Sources of truth: docs/DECISIONS.md > docs/MASTER_PLAN.md > docs/ROADMAP.md > docs/TASKS.md.
Relevant master-plan sections: {{SECTIONS e.g. D.2 F-07, E.2 J7-J8, H.3, J.1 error_instance, J.2 API-12}}.
Fixed stack: Next.js + FastAPI monolith + Postgres + SKIP LOCKED worker; Kiwi rules; provider adapter with
FakeProvider default; content as reviewed YAML; links only via error_map.yaml; bands only, labelled
"AI estimate - not an official TOPIK score". Do not change these.

## 1. Inspect first
- Read: {{FILES_TO_READ: known paths, or 'locate' instructions if unknown}}.
- Confirm prerequisites are present and working: {{PREREQS with how to check each}}.
- Search for existing implementations of {{CONCEPTS}} to avoid duplicates; extend, do not rewrite.
- Run make lint / typecheck / test and record the baseline.
- If anything below conflicts with the repository, stop and report before coding.

## 2. Goal and user journey
Goal: {{ONE_SENTENCE_VALUE}}.
Journey: {{STEP-BY-STEP from the learner's or admin's view, with screens}}.

## 3. Scope
In: {{BULLETS}}
Out (do not build): {{BULLETS incl. adjacent tracker rows}}

## 4. What to build
- UI: {{routes, components, states: loading / empty / error / retry / validation / locked}}
- API: {{endpoints with request/response, errors, auth, idempotency}}
- Database: {{tables/columns, migration NNNN, indexes, ownership, transactions}}
- Background jobs: {{job kinds, retries, idempotency}}
- Content: {{files, schema changes, review status rules}}
- AI: {{roles, prompt files + version bump, contracts, fallbacks}} (or 'none: deterministic only')
- Integration with existing features: {{what calls what; events to emit}}

## 5. Non-functional requirements
- Security/privacy: {{authz cases, data minimisation, no essay text in logs}}
- Accessibility: {{keyboard path, labels, announcements, lang="ko"}}
- Observability: {{log fields, Sentry, metrics, admin visibility}}
- Performance: {{p95 targets if relevant}}

## 6. Acceptance criteria (all must be shown with evidence)
{{AC-xx from master plan + milestone-specific Given/When/Then}}

## 7. Verify
Run: {{exact commands incl. e2e spec names and eval-smoke if prompts changed}}.
Report real outputs; mark anything not run as NOT RUN with the reason. No hardcoded success, no invented
answer keys, no fixtures in production paths.

## 8. Document and report
Update docs/TASKS.md (status -> "Implemented - not verified"), README/RUNBOOK if setup or operations
changed, .env.example for new variables, DECISIONS.md proposals if any.
Final report: milestone, what works, files changed, commands + results, decisions, limitations, next task.

## 9. Stop
Stop after {{MILESTONE_ID}}. Next recommended task: {{NEXT_ID}} ({{why it is unblocked or what blocks it}}).
```

## 5. How to work with this agent

Each session has two parties. I plan and write prompts here and keep this playbook current. Your coding agent builds one milestone and reports. You carry the report back to me, I check it against evidence, and then I update the tracker and write the next prompt.

### 5.1 The loop

1. Ask me for a section, or "continue".
2. I return one prompt from the section 4 template.
3. Paste it into the coding agent and let it finish.
4. Paste the agent's final report here, along with the CI link or test output, and attach the repository if this session can reach it.
5. I verify, set the status, log issues and deviations, and give you the next prompt.

### 5.2 Example commands

| Command | What you get |
| --- | --- |
| "Continue with the next task." | The prompt for the next Ready row |
| "Build the authentication section." | The P1.7 prompt (or its unmet prerequisite first) |
| "Implement Q53 practice." | The P2.7 prompt; later, the follow-on prompts in order |
| "Here is the agent's report for P2.3: …" | Verification, tracker update, next prompt |
| "P2.4 is blocked: no AI key yet." | Status Blocked, a workaround if one exists (FakeProvider), and the next unblocked row |
| "What's the state of the project?" | Tracker summary: Verified count, blockers, next 3 rows, gate readiness |
| "Prepare the paid pilot." | A G2 readiness check, then prompts for the unmet P4 rows |
| "We decided to use Neon and Fly.io." | A DECISIONS.md entry and adjusted prompts |
| "Add feature X." | A proposed tracker row with scope and priority; no prompt until you accept it |

### 5.3 Status rules (how the tracker stays honest)

| Status | Set when | Evidence required |
| --- | --- | --- |
| Not started | Default | — |
| Ready | All dependencies are Verified | Tracker check |
| In progress | A prompt has been handed to the agent | Your message |
| Blocked | A named blocker prevents progress | The blocker, with its owner |
| Implemented — not verified | The agent reports completion | The agent report |
| Verified | Each acceptance criterion has proof: CI run or test output showing the named tests passing, and for UI a screenshot, trace or recording; for gates, the measured numbers | Links or pasted output; I list what each AC was checked against |
| Deferred | You or a gate decision moves it out of scope | Decision entry |

**What never counts as completion:**

- Generated code alone.
- An agent saying that tests pass, without output.
- A metric target written as if it were a result.

If evidence is partial, the status stays "Implemented — not verified" and I list what is missing.

### 5.4 Keeping the repository in sync

I cannot write to your repository from here until one is connected to this workspace.

- **Until then:** this doc is the master record. After each verified milestone I update the tracker here and give you the matching `docs/TASKS.md` text to commit.
- **Once the repo exists:** connect it to a session so I can inspect it directly. From then on, prompts name real files, and verification uses repository evidence rather than reports alone.

## 6. First action now

Do P0.1 today, then start P1.1 with the section 2 prompt.

- [ ] Create a private GitHub repository `topik-coach`, with an empty README.
- [ ] Export the master plan and section 3 of this playbook as Markdown into `docs/MASTER_PLAN.md` and `docs/ROADMAP.md`. Create an empty `docs/DECISIONS.md` and `docs/TASKS.md`.
- [ ] Write your real weekly hours and budget at the top of `DECISIONS.md` (or tell me, and I'll re-date the roadmap).
- [ ] Paste the section 2 prompt into your coding agent with the repository open. It should pick P1.1 and stop after it.
- [ ] Send me the agent's report and the `make test` output, and connect the repository to a session if you can. I'll verify P1.1 and give you the P1.2 prompt.

In parallel this week, post the reviewer and rater openings (P0.2). That human track gates the pilot more than any code does.
