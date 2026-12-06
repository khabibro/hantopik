/**
 * Thin typed fetch client for the HanTopik API (docs/architecture/monorepo-boundaries.md).
 *
 * - Same origin by default: the browser calls relative `/api/v1/...`, which each Next.js app
 *   rewrites to the API (D-008), so session cookies are first-party. The client never reads or
 *   names cookies.
 * - Every request carries the CSRF header `X-Requested-With: hantopik` (D-008).
 * - On a 401 from a non-auth route it refreshes the session once (single flight: concurrent
 *   callers share one refresh, because a rotated refresh token must not be replayed) and retries.
 * - Errors are parsed from the API's shape `{"error": {"code", "message", "details"?}}`.
 * - It never throws: a network failure is `{ ok: false, status: 0 }`.
 *
 * Paths, methods, JSON bodies and success bodies are typed from @hantopik/types (generated from
 * the API's OpenAPI spec). Caching and retries beyond the one refresh belong to the caller.
 */
import type { paths } from "@hantopik/types";

export const CSRF_HEADER = "X-Requested-With";
export const CSRF_VALUE = "hantopik";

const API_PREFIX = "/api/v1";
/** Requests to these paths never trigger a refresh (they are the session endpoints themselves). */
const NO_REFRESH_PREFIX = "/auth/";

export type ApiError = { code: string; message: string; details?: unknown };

export type ApiResult<T> = {
  ok: boolean;
  status: number;
  /** The parsed JSON body when `ok`, else null. */
  data: T | null;
  /** The parsed API error when not `ok` and the body has the API's error shape, else null. */
  error: ApiError | null;
  /** The raw parsed JSON body (null if there was none or it was not JSON). */
  body: unknown;
};

// ---- Types derived from the OpenAPI paths -------------------------------------------------------

type Prefix = typeof API_PREFIX;
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** An API path without the `/api/v1` prefix, e.g. "/me/profile". */
export type ApiPath = {
  [K in keyof paths]: K extends `${Prefix}${infer P}` ? P : never;
}[keyof paths];

type PathItem<P extends ApiPath> = paths[`${Prefix}${P}`];

/** The HTTP methods the API defines for a path. */
export type MethodOf<P extends ApiPath> = {
  [M in HttpMethod]: [NonNullable<PathItem<P>[Lowercase<M> & keyof PathItem<P>]>] extends [never]
    ? never
    : M;
}[HttpMethod];

type Operation<P extends ApiPath, M extends HttpMethod> = NonNullable<
  PathItem<P>[Lowercase<M> & keyof PathItem<P>]
>;

type JsonBody<O> = O extends { requestBody: { content: { "application/json": infer B } } }
  ? B
  : never;

type SuccessCode = 200 | 201 | 202 | 204;
type SuccessBody<O> = O extends { responses: infer R }
  ? {
      [C in keyof R & SuccessCode]: R[C] extends { content: { "application/json": infer T } }
        ? T
        : null;
    }[keyof R & SuccessCode]
  : unknown;

export type RequestOptions<P extends ApiPath, M extends MethodOf<P>> = { method?: M } & ([
  JsonBody<Operation<P, M>>,
] extends [never]
  ? { json?: undefined }
  : { json: JsonBody<Operation<P, M>> });

export type ResponseOf<P extends ApiPath, M extends MethodOf<P>> = SuccessBody<Operation<P, M>>;

// ---- Client -------------------------------------------------------------------------------------

export type ApiClientOptions = {
  /** Base URL of the API routes. Default "/api/v1" (same origin, through the app's rewrite). */
  baseUrl?: string;
  /** fetch implementation. Default: the global fetch, looked up on every call. */
  fetch?: typeof fetch;
};

export type ApiClient = {
  request<P extends ApiPath, M extends MethodOf<P> = "GET" & MethodOf<P>>(
    path: P,
    init?: RequestOptions<P, M>,
  ): Promise<ApiResult<ResponseOf<P, M>>>;
  /** Refresh the session once; concurrent callers share the same attempt. Resolves to success. */
  refreshSession(): Promise<boolean>;
};

/** `{"error": {"code": string, "message"?: string, "details"?: unknown}}` → ApiError, else null. */
export function parseApiError(body: unknown): ApiError | null {
  if (typeof body !== "object" || body === null) return null;
  const err = (body as { error?: unknown }).error;
  if (typeof err !== "object" || err === null) return null;
  const { code, message, details } = err as { code?: unknown; message?: unknown; details?: unknown };
  if (typeof code !== "string") return null;
  const parsed: ApiError = { code, message: typeof message === "string" ? message : "" };
  if (details !== undefined) parsed.details = details;
  return parsed;
}

export function createApiClient(options: ApiClientOptions = {}): ApiClient {
  const baseUrl = (options.baseUrl ?? API_PREFIX).replace(/\/$/, "");
  const doFetch: typeof fetch = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  let refreshing: Promise<boolean> | null = null;

  function refreshSession(): Promise<boolean> {
    if (!refreshing) {
      refreshing = doFetch(`${baseUrl}/auth/refresh`, {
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

  async function send(path: string, method: string, json: unknown): Promise<ApiResult<unknown>> {
    const once = () =>
      doFetch(`${baseUrl}${path}`, {
        method,
        credentials: "same-origin",
        headers: {
          [CSRF_HEADER]: CSRF_VALUE,
          ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: json !== undefined ? JSON.stringify(json) : undefined,
      });

    let res: Response;
    try {
      res = await once();
      if (res.status === 401 && !path.startsWith(NO_REFRESH_PREFIX) && (await refreshSession())) {
        res = await once();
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
    return {
      ok: res.ok,
      status: res.status,
      data: res.ok ? body : null,
      error: res.ok ? null : parseApiError(body),
      body,
    };
  }

  return {
    request(path, init) {
      const opts = (init ?? {}) as { method?: string; json?: unknown };
      return send(path, opts.method ?? "GET", opts.json) as Promise<ApiResult<never>>;
    },
    refreshSession,
  };
}
