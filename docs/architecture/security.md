# Security

Status: draft (A0, 2026-12-06). Covers the controls in place, known gaps, and planned controls with
their milestones. Decisions D-007, D-008, D-009, D-010 are the authority for auth.

## Assets and threats

| Asset | Main threats |
|---|---|
| Learner essays and answers | Cross-user access (IDOR), staff over-reach, leakage into logs or AI call logs |
| Sessions | Token theft, CSRF, session fixation, stolen refresh token replay |
| Consent records | Tampering or deletion (must stay append-only) |
| Staff privileges | Privilege escalation, unaudited admin writes |
| Content and media | Uploading malicious or unlicensed files, serving drafts in production |
| AI budget | Abuse of evaluation endpoints, runaway cost |

## Controls in place (Now)

| Area | Control |
|---|---|
| Sign-in | Magic link only (no passwords). 32-byte token, SHA-256 stored, 15 min, single use, `SELECT … FOR UPDATE` on verify. 5 links per email per hour (Postgres count). Same 202 whether or not the account exists. |
| Tokens | Access JWT HS256, 1 h, issuer and type checked, `alg=none` rejected. `JWT_SECRET` ≥ 32 bytes, required outside tests; the API refuses to start without it. Refresh tokens opaque, 30 d, rotated on use; replay of a rotated token revokes the family. |
| Cookies | `ht_access`, `ht_refresh`: httpOnly, `SameSite=Lax`, `Secure` outside local, `Path=/`, first-party via the Next.js rewrite. |
| CSRF | Cookie-authenticated writes (and refresh/logout) need `X-Requested-With: hantopik`, else 403 `csrf`. Bearer requests are exempt. |
| Authorisation | User id from the token only; no route takes a user id; isolation tested (P1.7 AC2). `require_consents()` for consent-gated routes. Deleted users get 401. |
| Input | Pydantic on every body; unknown fields refused where it matters (`extra="forbid"`); validation errors return type/loc/msg only (no input echo). |
| Data minimisation | No name, phone, birth date or address stored; 18+ answer not stored; events carry no email. |
| Dev tools | Dev outbox mounted only in local/test (404 elsewhere); in staging/production sign-in returns 503 rather than logging links until an email provider exists. |
| Secrets | `.env` ignored by git; settings errors do not echo their input; no secrets in `NEXT_PUBLIC_*`. |
| Web | Session gate in middleware; the `/me` payload header is always overwritten server-side; `next` redirects accept relative paths only. |

## Known gaps (to fix)

| Gap | Risk today | Fix |
|---|---|---|
| `/api/docs` and `/openapi.json` open in every environment | None yet (no staging/production) | Basic auth outside local/test (A1 or P1.5) |
| No security headers (CSP, HSTS, frame-ancestors, referrer, nosniff) | Low locally | Next.js `headers()` in web (A1) and admin (A3); API sets nosniff and frame denial |
| CORS allows `*` methods and headers | Low (browser traffic is same-origin; no credentials) | Restrict to the methods and headers in use (A1) |
| No request id, unstructured logs | Hard to trace incidents; audit rows need a request id | JSON logs + `X-Request-ID` middleware (A2) |
| Access JWT valid up to 1 h after logout | Bounded by 1 h; every request re-loads the user, so suspension (A2) takes effect immediately | Accepted (D-007) |
| No roles enforcement | No admin routes exist yet | A2 |

## Planned controls

- **RBAC (A2).** Roles `learner, support, reviewer, content_manager, admin, super_admin`; code-defined
  permissions and role → permission tables; `require_permission()` on every admin route; an
  authorisation matrix test walks every OpenAPI route × role. `super_admin` only via
  `make grant-super-admin EMAIL=…`.
- **Suspension (A2).** `suspended_at` + reason; 403 `account_suspended` on every authenticated route;
  refresh families revoked when suspending.
- **Audit (A2).** Append-only `audit_log` written in the same transaction as each admin write (actor,
  action, entity, before/after summary without essay text, request id). Database trigger blocks
  `UPDATE`/`DELETE`/`TRUNCATE`; app role limited to `INSERT, SELECT` once hosting exists.
- **Staff sessions (A3, needs D-012).**
  - Ports do not isolate cookies: `localhost:3000` and `localhost:3001` share host-only cookies.
    Admin therefore uses its own cookie names (`ht_admin_access`, `ht_admin_refresh`) and tokens carry
    an audience (`web` / `admin`); learner tokens are refused on admin routes and the reverse.
  - In production the admin app runs on its own host (`admin.hantopik.com`) with `noindex`.
  - Staff refresh families end 8 h after sign-in, whatever the rotation.
- **Essay access (A4).** Support sees essay text only with `essays.read`; each read is audited. Essays
  are rendered as text, never HTML, in both apps.
- **AI (P2.4, A6).** Evaluation rate limits and daily caps in Postgres (D-002); budget cap and pause
  switch (503 `budget_paused`); `ai_call_log` stores metadata only.
- **Uploads (A8).** Sniff MIME from content, 20 MB limit, mp3/m4a/wav only, normalise to mp3, record
  duration, `rights_class` required; stored by object key, URLs derived.
- **Content (P2.1).** Draft content never served when `APP_ENV=production`; no book text, no copied
  official exam text or audio.

## Reporting and review

Security-relevant changes (new routes, permissions, cookie or token handling) are listed in each
milestone report under "Security notes", and the route's permission is recorded in
`docs/api/overview.md`.
