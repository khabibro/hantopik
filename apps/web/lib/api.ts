/**
 * Browser-side API access for the web app, through @hantopik/api-client: same origin (/api/v1/* is
 * rewritten to the API by Next, D-008), CSRF header on every request, one single-flight refresh on
 * a 401, and the API's error shape parsed. Paths and bodies are typed from @hantopik/types.
 */
import { createApiClient } from "@hantopik/api-client";

export type { ApiError, ApiResult } from "@hantopik/api-client";

const client = createApiClient();

export const apiFetch = client.request;

/** One refresh at a time: concurrent callers share it (a rotated token must not be reused). */
export const refreshSession = client.refreshSession;

/** Full navigation to /signin, keeping where the user was. */
export function goToSignin(): void {
  const next = window.location.pathname + window.location.search;
  window.location.assign(`/signin?next=${encodeURIComponent(next)}`);
}
