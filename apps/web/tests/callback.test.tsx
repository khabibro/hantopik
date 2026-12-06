import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CallbackHandler } from "@/components/auth/CallbackHandler";

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

async function renderCallback(token: string | null) {
  await act(async () => {
    render(<CallbackHandler token={token} />);
  });
}

beforeEach(() => {
  router.replace.mockReset();
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("CallbackHandler", () => {
  it("verifies once and redirects a new user to the profile step", async () => {
    const fetch = mockFetch(200, { user: {}, has_profile: false, has_required_consents: false });
    await renderCallback("tok");
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/v1/auth/verify");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ token: "tok" });
    expect((init.headers as Record<string, string>)["X-Requested-With"]).toBe("hantopik");
    expect(router.replace).toHaveBeenCalledWith("/start/profile");
  });

  it("uses the stored `next` once onboarding is done", async () => {
    sessionStorage.setItem("ht_next", "/progress");
    mockFetch(200, { user: {}, has_profile: true, has_required_consents: true });
    await renderCallback("tok");
    expect(router.replace).toHaveBeenCalledWith("/progress");
    expect(sessionStorage.getItem("ht_next")).toBeNull();
  });

  it("shows the resend state with the email prefilled for an expired link (AC3)", async () => {
    mockFetch(410, {
      error: { code: "link_expired", message: "x", details: { email: "late@example.com" } },
    });
    await renderCallback("tok");
    expect(screen.getByRole("heading", { level: 1, name: "This link has expired" })).toBeDefined();
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("late@example.com");
    expect(screen.getByRole("checkbox", { name: "I am 18 or older" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Send sign-in link" })).toBeDefined();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("shows the resend state for a used link", async () => {
    mockFetch(409, { error: { code: "link_used", message: "x", details: { email: "u@example.com" } } });
    await renderCallback("tok");
    expect(screen.getByRole("heading", { level: 1, name: "This link was already used" })).toBeDefined();
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("u@example.com");
  });

  it("shows the invalid state without calling the API when there is no token", async () => {
    const fetch = mockFetch(200, {});
    await renderCallback(null);
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 1, name: "This link does not work" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Go to sign in" }).getAttribute("href")).toBe("/signin");
  });

  it("offers a retry on a server error", async () => {
    mockFetch(500, { error: { code: "internal", message: "x" } });
    await renderCallback("tok");
    expect(screen.getByRole("heading", { level: 1, name: "We could not sign you in" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Try again" })).toBeDefined();
  });
});
