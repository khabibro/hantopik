/**
 * Entry point of @hantopik/types. The types themselves are generated into ./openapi.ts from the
 * API's OpenAPI spec (`make types`); CI fails when they are stale (`make types-check`).
 * Only aliases over the generated types belong here, never hand-written API shapes.
 */
export type { components, operations, paths } from "./openapi";

import type { components } from "./openapi";

/** A named schema from the API, e.g. `Schema<"MeOut">`. */
export type Schema<Name extends keyof components["schemas"]> = components["schemas"][Name];
