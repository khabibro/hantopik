import { afterEach, describe, expect, it, vi } from "vitest";
import { createApiClient, CSRF_HEADER, CSRF_VALUE, parseApiError } from "../src/index";

type Call = [string, RequestInit];

const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status });

/** A fetch mock that answers from a queue (one Response factory per call). */
function queue(...answers: (() => Response | Promise<Response>)[]) {
  return vi.fn<typeof fetch>(async () => {
    const next = answers.shift();
    if (!next) throw new Error("unexpected fetch");
    return next();
  });
}

const calls = (f: ReturnType<typeof queue>) => f.mock.calls as unknown as Call[];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("requests", () => {
  it("GET: same origin, CSRF header, no body and no content type", async () => {
    const f = queue(() => json(200, { status: "ok", version: "0.1.0", db: "ok" }));
    const res = await createApiClient({ fetch: f }).request("/health");
    expect(res).toMatchObject({ ok: true, status: 200, error: null, data: { status: "ok" } });
    const [url, init] = calls(f)[0];
    expect(url).toBe("/api/v1/health");
    expect(init.method).toBe("GET");
    expect(init.credentials).toBe("same-origin");
    expect(init.headers).toEqual({ [CSRF_HEADER]: CSRF_VALUE });
    expect(init.body).toBeUndefined();
  });

  it("JSON body: serialised with a JSON content type and the CSRF header", async () => {
    const f = queue(() => json(202, { status: "sent" }));
    await createApiClient({ fetch: f }).request("/auth/magic-link", {
      method: "POST",
      json: { email: "a@example.com", age_18_plus: true },
    });
    const [url, init] = calls(f)[0];
    expect(url).toBe("/api/v1/auth/magic-link");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({
      "X-Requested-With": "hantopik",
      "Content-Type": "application/json",
    });
    expect(JSON.parse(String(init.body))).toEqual({ email: "a@example.com", age_18_plus: true });
  });

  it("uses a custom base URL (trailing slash ignored)", async () => {
    const f = queue(() => json(200, {}));
    await createApiClient({ baseUrl: "http://api.test/api/v1/", fetch: f }).request("/me");
    expect(calls(f)[0][0]).toBe("http://api.test/api/v1/me");
  });

  it("looks up the global fetch on every call, not at creation", async () => {
    const client = createApiClient();
    const f = queue(() => json(200, {}));
    vi.stubGlobal("fetch", f);
    await client.request("/me");
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe("401 → one silent refresh", () => {
  it("refreshes once and retries the original request", async () => {
    const f = queue(
      () => json(401, { error: { code: "unauthorized", message: "No session" } }),
      () => json(200, { status: "ok" }),
      () => json(200, { user: { id: "u" } }),
    );
    const res = await createApiClient({ fetch: f }).request("/me");
    expect(res).toMatchObject({ ok: true, status: 200, data: { user: { id: "u" } } });
    expect(calls(f).map(([u, i]) => `${i.method} ${u}`)).toEqual([
      "GET /api/v1/me",
      "POST /api/v1/auth/refresh",
      "GET /api/v1/me",
    ]);
    expect(calls(f)[1][1].headers).toEqual({ [CSRF_HEADER]: CSRF_VALUE });
    expect(calls(f)[1][1].credentials).toBe("same-origin");
  });

  it("returns the 401 without retrying when the refresh fails", async () => {
    const f = queue(
      () => json(401, { error: { code: "unauthorized", message: "No session" } }),
      () => json(401, { error: { code: "refresh_reused", message: "Reused" } }),
    );
    const res = await createApiClient({ fetch: f }).request("/me");
    expect(res).toMatchObject({ ok: false, status: 401, data: null, error: { code: "unauthorized" } });
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("does not retry a second time when the retried request is 401 again", async () => {
    const f = queue(
      () => json(401, {}),
      () => json(200, { status: "ok" }),
      () => json(401, { error: { code: "unauthorized", message: "Still no" } }),
    );
    const res = await createApiClient({ fetch: f }).request("/me");
    expect(res.status).toBe(401);
    expect(f).toHaveBeenCalledTimes(3);
  });

  it("never refreshes for the auth endpoints themselves", async () => {
    const f = queue(() => json(401, { error: { code: "refresh_invalid", message: "Invalid" } }));
    const res = await createApiClient({ fetch: f }).request("/auth/logout", { method: "POST" });
    expect(res.status).toBe(401);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("shares one refresh between concurrent 401s (single flight)", async () => {
    let releaseRefresh!: () => void;
    const refreshGate = new Promise<void>((r) => (releaseRefresh = r));
    const f = vi.fn(async (url: string) => {
      if (url.endsWith("/auth/refresh")) {
        await refreshGate;
        return json(200, { status: "ok" });
      }
      return f.mock.calls.filter(([u]) => u === url).length <= 1 ? json(401, {}) : json(200, {});
    });
    const client = createApiClient({ fetch: f as unknown as typeof fetch });
    const both = Promise.all([client.request("/me"), client.request("/health")]);
    await vi.waitFor(() => expect(f).toHaveBeenCalledTimes(3));
    releaseRefresh();
    const [a, b] = await both;
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(f.mock.calls.filter(([u]) => u.endsWith("/auth/refresh"))).toHaveLength(1);
  });

  it("starts a new refresh once the previous one has finished", async () => {
    const client = createApiClient({
      fetch: queue(
        () => json(401, {}),
        () => json(200, {}),
        () => json(200, {}),
        () => json(401, {}),
        () => json(200, {}),
        () => json(200, {}),
      ),
    });
    expect((await client.request("/me")).status).toBe(200);
    expect((await client.request("/me")).status).toBe(200);
  });

  it("refreshSession() resolves false on a network error", async () => {
    const f = queue(() => Promise.reject(new TypeError("offline")));
    expect(await createApiClient({ fetch: f }).refreshSession()).toBe(false);
  });
});

describe("responses and errors", () => {
  it("parses the API error shape, keeping details", async () => {
    const f = queue(() =>
      json(403, {
        error: { code: "consent_required", message: "Consent required", details: { missing: ["terms"] } },
      }),
    );
    const res = await createApiClient({ fetch: f }).request("/me");
    expect(res).toEqual({
      ok: false,
      status: 403,
      data: null,
      error: { code: "consent_required", message: "Consent required", details: { missing: ["terms"] } },
      body: { error: { code: "consent_required", message: "Consent required", details: { missing: ["terms"] } } },
    });
  });

  it("a non-JSON or empty body gives body null and error null", async () => {
    const f = queue(() => new Response("<html>Bad gateway</html>", { status: 502 }));
    const res = await createApiClient({ fetch: f }).request("/me");
    expect(res).toEqual({ ok: false, status: 502, data: null, error: null, body: null });
  });

  it("a network failure is status 0, never a throw", async () => {
    const f = queue(() => Promise.reject(new TypeError("offline")));
    const res = await createApiClient({ fetch: f }).request("/me");
    expect(res).toEqual({ ok: false, status: 0, data: null, error: null, body: null });
  });

  it("parseApiError accepts only the API's error shape", () => {
    expect(parseApiError({ error: { code: "csrf", message: "Missing header" } })).toEqual({
      code: "csrf",
      message: "Missing header",
    });
    expect(parseApiError({ error: { code: "x" } })).toEqual({ code: "x", message: "" });
    expect(parseApiError({ detail: "Not Found" })).toBeNull();
    expect(parseApiError({ error: "boom" })).toBeNull();
    expect(parseApiError({ error: { message: "no code" } })).toBeNull();
    expect(parseApiError(null)).toBeNull();
    expect(parseApiError("text")).toBeNull();
  });
});
