/**
 * Browser-side API client. Same origin: /api/v1/* is rewritten to the API by Next (D-008), so the
 * session cookies are first-party. Every request carries the CSRF header. On a 401 it refreshes
 * the session once (single flight) and retries.
 */
import { CSRF_HEADER, CSRF_VALUE } from "@/lib/auth";

export type ApiError = { code: string; message: string; details?: unknown };
export type ApiResult<T> = {
  ok: boolean;
  status: number;
  data: T | null;
  error: ApiError | null;
  body: unknown;
};

let refreshing: Promise<boolean> | null = null;

/** One refresh at a time: concurrent callers share it (a rotated token must not be reused). */
export function refreshSession(): Promise<boolean> {
  if (!refreshing) {
    refreshing = fetch("/api/v1/auth/refresh", {
      method: "POST",
      credentials: "same-origin",
      headers: { [CSRF_HEADER]: CSRF_VALUE },
    })
      .then((r) => r.ok)
      .catch(() => false)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

export async function apiFetch<T>(
  path: string,
  init: { method?: string; json?: unknown } = {},
): Promise<ApiResult<T>> {
  const send = () =>
    fetch(`/api/v1${path}`, {
      method: init.method ?? "GET",
      credentials: "same-origin",
      headers: {
        [CSRF_HEADER]: CSRF_VALUE,
        ...(init.json !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: init.json !== undefined ? JSON.stringify(init.json) : undefined,
    });

  let res: Response;
  try {
    res = await send();
    if (res.status === 401 && !path.startsWith("/auth/") && (await refreshSession())) {
      res = await send();
    }
  } catch {
    return { ok: false, status: 0, data: null, error: null, body: null };
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  const error = res.ok ? null : ((body as { error?: ApiError } | null)?.error ?? null);
  return { ok: res.ok, status: res.status, data: res.ok ? (body as T) : null, error, body };
}

/** Full navigation to /signin, keeping where the user was. */
export function goToSignin(): void {
  const next = window.location.pathname + window.location.search;
  window.location.assign(`/signin?next=${encodeURIComponent(next)}`);
}
