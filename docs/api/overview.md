# API overview

Status: draft (A0, 2026-12-06). Describes the API as built (P1.7) and the conventions new routes follow.
The machine-readable spec is FastAPI's OpenAPI at `/api/docs` (`/openapi.json`); from A1 the TS types in
`packages/types` are generated from it.

## Conventions

- REST, JSON, everything under `/api/v1`.
- **Success bodies are plain JSON** (the resource or a small object). No `{success, data}` envelope.
- **Errors** always use one shape, with a stable machine-readable `code`:

  ```json
  {"error": {"code": "consent_required", "message": "Consent is required",
             "details": {"missing": ["ai_processing_overseas"]}}}
  ```
  `details` is optional. Validation errors list `type`, `loc`, `msg` per field (never the input).
- **Auth:** `Authorization: Bearer <access JWT>` or the `ht_access` cookie (D-008). The user id comes
  from the token only; learner routes never take a user id.
- **CSRF:** cookie-authenticated `POST`/`PUT`/`PATCH`/`DELETE` must send `X-Requested-With: hantopik`.
- **Status codes:** 200/201/202 success; 400 bad token; 401 not signed in; 403 forbidden (csrf, consent,
  permission, suspension); 404 not found; 409 conflict; 410 gone; 422 validation; 429 rate limited;
  503 dependency unavailable.
- **Pagination (proposed for A4; confirmed when the first list route ships):** `?page=1&page_size=50`
  (max 200), `?sort=field` / `?sort=-field`, filters as named query parameters; response
  `{"items": [...], "total": n, "page": 1, "page_size": 50}`.

## Endpoints (Now)

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | — | Liveness + DB round-trip; 503 `db_unavailable` |
| POST | `/auth/magic-link` | — | `{email, age_18_plus}` → 202 `{"status":"sent"}` |
| POST | `/auth/verify` | — | `{token}` → sets cookies, `{user, has_profile, has_required_consents}` |
| POST | `/auth/refresh` | refresh cookie + CSRF | Rotates both tokens |
| POST | `/auth/logout` | CSRF if a cookie is present | Revokes the refresh family, clears cookies |
| GET | `/me` | session | `{user, profile, consents, flags}` |
| PUT | `/me/profile` | session (+ CSRF) | Partial upsert of exam date, target writing, minutes/day, UI language |
| POST | `/me/consents` | session (+ CSRF) | `{kind, version, granted}` → 201; append-only |
| GET | `/dev/outbox?email=` | — | Latest dev email + link; **only mounted in local/test** |

Admin routes (A2 onwards) live under `/api/v1/admin/*`, each with `require_permission("…")`; the
permission is listed next to the route in this file when it ships.

## Error codes in use

| Code | Status | Where |
|---|---|---|
| `validation_error` | 422 | Any body or query that fails Pydantic validation |
| `http_<status>` | 404, 405, … | Unmatched routes and methods |
| `db_unavailable` | 503 | `/health` |
| `unauthenticated` | 401 | Missing, invalid or expired token; deleted user |
| `csrf` | 403 | Cookie-authenticated write without the CSRF header |
| `consent_required` | 403 | `require_consents()`; `details.missing` |
| `age_required` | 422 | Magic-link request with `age_18_plus=false` |
| `rate_limited` | 429 | More than 5 magic links per email per hour |
| `link_invalid` | 400 | Unknown sign-in token |
| `link_used` | 409 | Sign-in link already used; `details.email` |
| `link_expired` | 410 | Sign-in link expired; `details.email` |
| `account_deleted` | 403 | Verify for a deleted account |
| `refresh_reused` | 401 | Rotated refresh token replayed; family revoked |
| `email_unavailable` | 503 | Sign-in outside local/test until an email provider exists (P1.5) |
| `not_found` | 404 | Dev outbox has no email for the address |

Planned: `account_suspended` (403, A2), `permission_denied` (403, A2), `budget_paused` (503, A6),
evaluation daily cap (429, P2.4).
