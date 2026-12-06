# D-011 proposal: where content is authored

Status: **OPEN, needs your decision before A7.** This page compares the options; it does not choose one.
It does not block P2.1 to A6: under every option, writing content (lessons, structures, items Q51–Q54,
taxonomy, `error_map`) starts as YAML in git through the P2.1 pipeline, and the admin content browser (A5)
is read-only.

## Constraints that hold under every option

- One JSON Schema per content type; the same validator runs in `make content-check`, in CI and (for DB-authored
  content) on publish.
- Every object has `id`, `version`, `rights_class`, `review.status`, `review.reviewed_by`. Versions are
  immutable: a change creates version n+1. Published mocks are frozen snapshots of item id + version.
- Draft content is never served when `APP_ENV=production`.
- No book text, no copied official exam text or audio.
- The LLM never writes lesson links; `error_map` is the only link path.

## Option 1: YAML in git is the source of truth; admin is read/preview only

**Pros**
- One source of truth and one review path (pull requests), with history, diff and rollback for free.
- `content-check` blocks bad content before merge; `error_map` link integrity is checked in CI next to the
  rule engine tests that depend on it.
- Smallest build: A7 (authoring) is not needed; A5 already gives preview and diff.
- Reproducible eval runs: a commit pins the exact content.

**Cons**
- Authors need git and PRs. Fine for a technical founder; slow for hired content staff.
- Listening/reading volume is high (a single mock is 100 multiple-choice items plus writing); hand-editing
  hundreds of items, options, evidence spans and trap types in YAML is error-prone without tooling.
- Audio does not belong in git: YAML would reference object keys, so uploads still need a separate
  path (an upload tool or A8 upload screen that returns a key to paste into YAML).
- Publishing needs a merge and a deploy (or an import job), so a typo fix is not instant.

**Migration path**
- Nothing to migrate. P2.1's import job loads YAML into `content_doc` on deploy.
- A8 adds an upload screen that stores audio and returns the object key.
- If the volume problem appears, move to Option 2 later: import the YAML once and switch those types to DB authoring.

## Option 2: admin authoring for listening/reading items and mocks; writing content stays in git

**Pros**
- The high-volume, media-heavy content (L/R items with audio, passages, mocks) gets forms, upload
  validation, bulk CSV/YAML import and previews, which is where a UI saves the most time.
- The writing taxonomy and `error_map`, which the rule engine and AI evaluation depend on, keep PR
  review and CI checks.
- Mock snapshots, per-item statistics and item versions already live in the database (A9), so
  authoring them there avoids a round-trip through git.

**Cons**
- Two sources of truth and two review processes (PR for writing; draft → review → publish in admin for L/R).
- Needs DB-side versioning, review workflow, audit and backups for authored content; content-check must
  run server-side on publish.
- Cross-references between the two worlds (e.g. a bank entry or analytics joining writing and L/R
  content) must use stable ids and versions on both sides.
- Eval reproducibility for L/R needs an export snapshot per eval run.

**Migration path**
- P2.1 pipeline unchanged for writing.
- A9 builds the item model and bulk import using the same schema as content-check; any early L/R YAML is
  imported once, then the database is the master for those types.
- A periodic YAML/JSON export (backup and eval snapshots).

## Option 3: admin authoring for everything; nightly YAML export to git as a backup

**Pros**
- One authoring experience for everyone; scales to non-technical content staff.
- Instant publish, no deploy needed for content.
- One workflow (draft → review → publish) and one audit trail.

**Cons**
- Largest build: editors for lessons, structures, items, taxonomy and `error_map` (with link integrity), plus
  diff and review UI.
- `error_map` and taxonomy changes no longer pass through PR review and CI before going live; the
  rule engine's tests depend on DB state unless every publish runs the full check suite server-side.
- The nightly export is a backup, not review: git history becomes machine commits, and the export job
  needs a git write credential in production (a new secret and ops task).
- Dev, CI and eval need seeds generated from the export; export and DB can drift between runs.
- Larger attack surface: `content.publish` changes live teaching content immediately.

**Migration path**
- P2.1 YAML imported into the database once; YAML in `content/` becomes generated (read-only).
- Server-side content-check on publish; CI seeds from the latest export.
- Nightly export job (P2.3 job table) commits to a content branch.

## Questions that decide it

1. Who will author content before the October 2027 launch: you alone, or hired content staff, and are
   they comfortable with git?
2. Expected volume by launch: how many listening/reading items and how many mocks?
3. How is audio produced and licensed (recorded in-house, commissioned, licensed), and who sets
   `rights_class`?
4. How fast must a content fix reach learners (minutes vs the next deploy)?
