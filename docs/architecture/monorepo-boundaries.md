# Monorepo boundaries

Status: A1 (2026-12-06). The JS workspace (pnpm workspaces + Turborepo, D-014) and `packages/tsconfig`,
`eslint-config`, `types`, `api-client` exist; `apps/admin` arrives in A3 and `packages/ui` only once both
apps need it.

## Target layout

```
hantopik/
├── apps/
│   ├── web/      Next.js student app            :3000   (exists)
│   ├── admin/    Next.js admin dashboard        :3001   (A3)
│   └── api/      FastAPI + worker               :8000   (exists; worker P2.3)
├── packages/                                            (A1 unless noted; exist now)
│   ├── tsconfig/       shared TS configs
│   ├── eslint-config/  shared flat config
│   ├── types/          TS types generated from the API's OpenAPI
│   ├── api-client/     typed fetch client on top of packages/types
│   └── ui/             shared primitives, only once both apps use them (A3 or later)
├── content/   eval/   infra/ (P1.5)   scripts/   docs/
└── Makefile  package.json  pnpm-workspace.yaml  turbo.json  docker-compose.yml
```

## Boundaries

| Unit | Owns | Must not own / do |
|---|---|---|
| `apps/api` | All business rules, validation (Pydantic), authorisation, persistence, migrations, jobs, AI calls, the OpenAPI spec | UI concerns; trusting any user id from the request; serving draft content in production |
| `apps/api` worker | Executing `job` rows (evaluation, imports, exports) | Its own HTTP surface; logic that differs from the API's services (it calls the same services) |
| `apps/web` | Learner UI: routes, feature folders, copy in `lib/strings.ts`, the session gate | Any admin capability; authorisation decisions (it only hides UI; the API enforces); hand-written API types once `packages/types` exists; secrets in `NEXT_PUBLIC_*` |
| `apps/admin` | Staff UI: `(dashboard)` routes, `features/<module>/`, tables, charts, role-aware navigation | Learner features; its own copy of permissions as the source of truth (it reads `GET /me` and the permission map from the API; UI checks are convenience only); sharing cookies with `apps/web` (see `security.md`) |
| `packages/types` | Generated TS types for API requests and responses | Hand edits (regenerate; CI fails when stale); runtime code |
| `packages/api-client` | `fetch` wrapper: same-origin `/api/v1`, CSRF header, 401 → one refresh, error parsing into `{code, message, details}` | Business logic; caching (TanStack Query in admin, server components in web do that); knowledge of cookie names |
| `packages/tsconfig`, `packages/eslint-config` | Shared configs | App-specific rules (keep those in the app) |
| `packages/ui` | Primitives used by **both** apps (Button, Input, Dialog, Table, Badge, EmptyState) | App-specific components; anything only one app uses; design tokens' values (each app keeps its own palette, same token names) |
| `content/` | Source content as YAML + JSON Schema, reviewed by PR (until D-011 says otherwise) | Book text, copied official exam text or audio |
| `eval/` | Fixture sets and gold labels for G1/G2/G3 | Learner data that is not anonymised and consented (`research_use`) |
| `infra/` | Docker, Postgres init, deploy config | Secrets |
| `scripts/` | Dev runner, CI runner, content check, env/secret helpers | Application logic |
| `docs/` | Decisions, roadmap, workflow, architecture, API, operations | Instructions that contradict a decision entry |

## Dependency rules

- `apps/*` may depend on `packages/*`. Packages never depend on apps.
- `packages/api-client` depends on `packages/types`; `packages/types` depends on nothing at runtime.
- `apps/web` and `apps/admin` never import from each other. Shared code goes to a package once two
  consumers need it, not before.
- Python stays outside pnpm. Turborepo runs JS tasks only; the Makefile is the single entry point and
  calls both (`make dev`, `make ci`, `make web`, `make admin`, `make api`).
- Validation lives in Pydantic. TS types are generated, never hand-written. Zod only for client-only
  forms that have no API schema.

## How the boundaries are checked

| Rule | Check (milestone) |
|---|---|
| Generated types are current | `make types-check` (CI job `types`) regenerates from the API's OpenAPI and fails on a diff (in place, A1) |
| No cross-app imports | ESLint `no-restricted-imports` in `@hantopik/eslint-config` (`boundaries.mjs`), used by every app and package: bans `apps/` paths, app package names and relative paths into a sibling app (in place, A1) |
| No admin capability in web | Every admin route requires a permission (authorisation matrix test, A2); web has no admin routes |
| No secrets in `NEXT_PUBLIC_*` | Env validation script per mode (not built yet; carried over from the A0 gap list, see the A1 evidence in ROADMAP) |
