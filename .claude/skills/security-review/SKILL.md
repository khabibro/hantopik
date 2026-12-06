---
name: security-review
description: HanTopik security checklist. Use before merging any milestone that adds or changes API routes, auth, consent, uploads, admin writes, logging or AI calls, and when reviewing such a diff.
---
<!-- Adapted from everything-claude-code (MIT), skills/security-review/SKILL.md, 2026-12-06. Licence: .claude/THIRD_PARTY_NOTICES.md -->

# Security review (HanTopik)

**Advisory only.** This skill produces findings. It never edits code by itself; fixes are made
separately, by the person or in a follow-up change they ask for. `make ci` stays the merge gate.

Authority, in order: `docs/DECISIONS.md` (D-007 auth, D-008 cookies/CSRF, D-009 dev outbox),
`docs/architecture/security.md`, this checklist.

## How to run it

1. Scope: `git diff main...HEAD` (or the files named). Review changed code; unchanged code only
   for CRITICAL issues.
2. Walk the checklist below. Mark each item PASS, FAIL (with `file:line`) or N/A.
3. Report only findings you are more than 80% sure of. HIGH and CRITICAL need `file:line` proof
   and the concrete failure (input → state → outcome). Zero findings is a valid result.
4. Severity: CRITICAL (exploitable, data loss, cross-user access) blocks the merge; HIGH should be
   fixed before merge; MEDIUM/LOW are notes.

## Checklist

### 1. Identity and authorisation
- [ ] The user id comes from `current_user()` (the verified token) only. No learner route takes a
      user id from the path, query or body.
- [ ] Every new learner route has an isolation test: user A cannot read or change user B's data.
- [ ] Consent-gated features use `require_consents(...)` (writing: `REQUIRED_FOR_WRITING`).
- [ ] Every admin route declares `require_permission("...")`. **Upcoming (A2):** until RBAC lands,
      there must be no admin routes at all; after A2 the authorisation matrix test enforces it.
- [ ] Suspended/deleted users are refused (401 now; 403 `account_suspended` from A2).

### 2. Sessions, cookies, CSRF (D-007, D-008)
- [ ] Tokens never appear in response bodies, logs, URLs we log, or `event.props`.
- [ ] Cookies stay httpOnly, `SameSite=Lax`, `Secure` outside local, `Path=/`. Do not "upgrade" to
      `SameSite=Strict` or a double-submit token: the CSRF control is the header
      `X-Requested-With: hantopik` on cookie-authenticated writes.
- [ ] New state-changing routes that accept the cookie go through `current_user()` (which checks
      CSRF) or call `check_csrf()`.
- [ ] Magic links and refresh tokens are stored only as SHA-256 hashes; single use; rotation intact.

### 3. Input and output
- [ ] Every body/query is a Pydantic model; `extra="forbid"` where unknown fields could matter.
- [ ] SQL is SQLAlchemy expressions or `text()` with bound parameters; never string formatting with
      request data.
- [ ] Errors use `ApiError` and the shape `{"error":{"code","message","details"?}}`. Success bodies
      are plain JSON (no `{success, data}` envelope). Error details never echo input or secrets.
- [ ] User text (essays, answers) is rendered as text, never as HTML (`dangerouslySetInnerHTML` is a
      finding).

### 4. Append-only records
- [ ] `consent` rows are only inserted: no UPDATE/DELETE path in routes, services or repositories.
- [ ] `audit_log` (from A2) is only inserted, in the same transaction as the action it records; the
      database trigger blocks UPDATE/DELETE/TRUNCATE.
- [ ] `event` rows carry no personal data (no email, no essay text).

### 5. Dev-only surfaces
- [ ] The dev outbox and any other dev-only route are mounted only when `APP_ENV` is `local` or
      `test` (`settings.dev_tools_enabled`). A test asserts 404 in staging/production.
- [ ] No sign-in links, tokens or essay text are logged outside local/test.

### 6. Rate limits and cost
- [ ] Limits live in Postgres (no Redis): sign-in (5/email/hour), evaluation daily caps (D-002),
      uploads. New expensive operations get a limit and a 429 code.
- [ ] AI calls go through the provider adapter; `ai_call_log` stores metadata only, never essay text;
      budget pause returns 503 `budget_paused` (A6).

### 7. Data minimisation and privacy
- [ ] No name, phone, birth date or address stored. The 18+ answer is not stored.
- [ ] New personal data is covered by export/deletion (MASTER_PLAN K).

### 8. Uploads (A8 onwards)
- [ ] MIME sniffed from content (not extension), 20 MB limit, mp3/m4a/wav only, normalised to mp3,
      duration recorded, `rights_class` required, stored by object key (URLs derived, not stored).

### 9. Content
- [ ] Draft content is never served when `APP_ENV=production`.
- [ ] No book text, copied official exam text or audio in the repo, DB, fixtures or prompts.

### 10. Secrets and configuration
- [ ] No secrets in code, fixtures or `NEXT_PUBLIC_*`. Required secrets are validated at start-up
      (pydantic-settings), and settings errors do not echo their input.
- [ ] CORS stays an explicit origin list; never `*` together with credentials.
- [ ] OpenAPI (`/api/docs`) is behind basic auth outside local/test once staging exists.

### 11. Dependencies
- [ ] New dependencies are named and justified in the milestone report; lockfiles committed
      (`uv.lock`, `pnpm-lock.yaml`). Optional: `pnpm audit --prod` in `apps/web`.

## Report format

```text
[SEVERITY] Short title
File: path/to/file.py:42
Issue: what is wrong and the concrete failure.
Fix: the change to make (described, not applied).
```

End with the checklist summary (PASS / FAIL / N/A per section), `Checks run:` (commands and
results) and `Residual risk:` (what could not be verified).
