# Database

Status: draft (A0, 2026-12-06). Postgres 16. Migrations are hand-written Alembic revisions
(`apps/api/alembic/versions/`), numbered `0001`, `0002`, …; `alembic check` (types and server defaults
compared) runs in pytest. MASTER_PLAN J.1 is the schema reference for learner tables.

## Conventions

- UUID primary keys generated in Python (`uuid4`), no server default. `bigserial` for high-volume
  append tables (`event`, `dev_outbox`; later `audit_log`, `ai_call_log`).
- `timestamptz not null default now()` for `created_at`; `updated_at` set explicitly on update.
- Named constraints and indexes: `ck_<table>_<what>`, `uq_<table>_<cols>`, `ix_<table>_<cols>`.
- Email is `citext`. Tokens are stored only as SHA-256 hashes.
- Downgrades drop only the revision's own objects; `citext` stays.
- Destructive or data-rewriting migrations need your approval first (prompt section 11).

## Now (0001, 0002)

| Table | Purpose | Key points |
|---|---|---|
| `app_user` | Identity | `auth_sub` unique, `email` citext unique, `role` check (`learner`, `reviewer`, `admin`), `deleted_at` |
| `event` | Product events | `user_id` nullable (`on delete set null`), `props` jsonb (never personal data), index (`name`, `created_at`) |
| `flag` | Feature flags (D-004) | `scores_numeric = false` seeded |
| `learner_profile` | One row per learner (J.1) | `exam_format` fixed `TOPIK_II_PBT`, `target_writing` 0–100, `minutes_per_day` 10–240, `ui_language`, cascade on user delete |
| `consent` | Append-only consents (J.1) | `kind` check (terms, ai_processing_overseas, research_use, marketing), latest row per kind wins, cascade |
| `magic_link` | Sign-in links (D-007) | `token_hash` unique, 15 min `expires_at`, `used_at`, index (`email`, `created_at`) for the rate limit |
| `refresh_token` | Rotating refresh tokens | `token_hash` unique, `family_id`, `revoked_at`, cascade |
| `dev_outbox` | Dev/test email capture (D-009) | Written only when `APP_ENV` is local or test |

## Planned changes, by milestone

Names below are indicative. Each table's exact columns are defined in its milestone, against
MASTER_PLAN J.1 where it covers the table, and recorded here when merged.

| Milestone | Migration | Change |
|---|---|---|
| A2 | 0003 | Widen `ck_app_user_role` to `learner, support, reviewer, content_manager, admin, super_admin` (drop and re-create the check; existing values stay valid, no data rewrite). Add `app_user.suspended_at`, `app_user.suspended_reason`. New `audit_log` (bigserial, actor, action, entity_type, entity_id, before/after summary jsonb, request_id, created_at) with a trigger that rejects `UPDATE`/`DELETE` and a statement trigger that rejects `TRUNCATE`. (`practice_enabled` is not seeded; see D-013.) |
| A3 | 0004 (if needed) | Staff session cap: `refresh_token.session_started_at` (or derive from the family's first row), audience per token family (`web`/`admin`). Settings table for registration cap, maintenance mode, daily limits, AI budget. Pending D-012. |
| P2.1 | | `content_doc` (id, version, rights_class, review status/by, body), immutable versions, `error_map`. Exact shape from the playbook. |
| P2.3 | | `job` (status, kind, payload, attempts, run_after, locked_at…) used with `FOR UPDATE SKIP LOCKED`; writing drafts/submissions. |
| P2.4 | | Evaluation results, issues, `ai_call_log` (metadata only, never essay text), evaluation rate-limit counters. |
| P2.5–P2.7 | | Rewrites, transfer tests, learner state. |
| A6 | | Review labels (per issue: correct / incorrect / partial + sub_category) feeding `eval/`. |
| L0 | | Seed flags `listening_enabled`, `reading_enabled`, `mock_enabled`, `banks_enabled` = `false` (D-013). |
| L1 | | The ONE `item` model for every section (`section`, `item_type`, options, answer, explanation, evidence span, trap type, level, difficulty) loaded from content YAML, and the ONE `attempt` / `answer` model (with evidence selection and trap analysis). |
| L2 | | Bank engine: `bank_entry` (user, bank: writing/listening/reading, source type + id), review schedule (due dates counted back from `learner_profile.exam_date`), `bank_review` results. |
| A8 | | `media_object` (object key, mime, size, duration, rights_class); URLs derived, never stored. |
| L3 | | Listening items reference `media_object` and carry a transcript; same item/attempt tables as L1. |
| A9 | | Bulk import/export on the L1 item model; mock definitions and frozen snapshots (item id + version); per-item statistics. |
| L4 | | Mock attempts: per-session timing, autosave, objective L/R scores, writing estimate; results feed banks and progress. |
| Later | | Export/deletion requests (MASTER_PLAN K, API-04). |

## Isolation and access rules

- Learner tables are always read through a repository function that takes `user_id`.
- Admin reads of essay text require `essays.read` and write an audit row (A2/A4).
- `audit_log` is append-only in the database. Once hosting exists, the app connects with a role that
  has only `INSERT, SELECT` on it; migrations run with a separate owner role.

## Indexing (A4 and later)

Admin list queries (users, content, reviews, audit) are paginated server-side and must use an index
for their filter and sort; each list milestone records `EXPLAIN` output for its main query.
