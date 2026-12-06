# @hantopik/types

TypeScript types generated from the API's OpenAPI spec with
[openapi-typescript](https://openapi-ts.dev). **Do not edit `openapi.json` or `src/openapi.ts` by hand.**

- `make types` exports the spec from `apps/api` (always with `APP_ENV=test`, no database needed) to
  `openapi.json` and regenerates `src/openapi.ts`.
- `make types-check` does the same and fails if the committed files changed (CI job `types`). After
  changing an API schema or route, run `make types` and commit the result with the API change.
- `src/index.ts` re-exports `paths`, `components`, `operations` and the `Schema<"Name">` alias.
