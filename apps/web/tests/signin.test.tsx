import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SigninForm } from "@/components/auth/SigninForm";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function mockFetch(status: number, body: unknown = {}) {
  const fn = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

const email = () => screen.getByLabelText("Email") as HTMLInputElement;
const age = () => screen.getByRole("checkbox", { name: "I am 18 or older" }) as HTMLInputElement;
const submit = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Send sign-in link" }));
  });
};

describe("SigninForm validation", () => {
  it("shows both errors, marks fields invalid and focuses the email; no request", async () => {
    const fetch = mockFetch(202);
    render(<SigninForm />);
    await submit();
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getByText("Enter your email address.")).toBeDefined();
    expect(screen.getByText("You need to be 18 or older to use HanTopik.")).toBeDefined();
    expect(email().getAttribute("aria-invalid")).toBe("true");
    expect(age().getAttribute("aria-invalid")).toBe("true");
    expect(email().getAttribute("aria-describedby")).toContain("email-error");
    expect(document.activeElement).toBe(email());
  });

  it("requires the 18+ checkbox even with a valid email", async () => {
    const fetch = mockFetch(202);
    render(<SigninForm />);
    fireEvent.change(email(), { target: { value: "ana@example.com" } });
    await submit();
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.queryByText("Enter your email address.")).toBeNull();
    expect(document.activeElement).toBe(age());
  });

  it("rejects a malformed email", async () => {
    mockFetch(202);
    render(<SigninForm />);
    fireEvent.change(email(), { target: { value: "ana@" } });
    fireEvent.click(age());
    await submit();
    expect(screen.getByText(/Enter a valid email address/)).toBeDefined();
  });

  it("sends the request and shows 'Check your email'", async () => {
    const fetch = mockFetch(202, { status: "sent" });
    render(<SigninForm />);
    fireEvent.change(email(), { target: { value: " ana@example.com " } });
    fireEvent.click(age());
    await submit();
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/v1/auth/magic-link");
    expect(JSON.parse(String(init.body))).toEqual({ email: "ana@example.com", age_18_plus: true });
    expect(screen.getByRole("heading", { name: "Check your email" })).toBeDefined();
    expect(screen.getByText(/We sent a sign-in link to ana@example.com/)).toBeDefined();
    expect(screen.queryByRole("link", { name: "Open the dev outbox" })).toBeNull();
  });

  it("shows the dev outbox hint only when asked to", async () => {
    mockFetch(202, { status: "sent" });
    render(<SigninForm devHint initialEmail="dev@example.com" />);
    fireEvent.click(age());
    await submit();
    expect(screen.getByRole("link", { name: "Open the dev outbox" }).getAttribute("href")).toBe(
      "/api/v1/dev/outbox?email=dev%40example.com",
    );
  });

  it("shows a friendly wait message on 429", async () => {
    mockFetch(429, { error: { code: "rate_limited", message: "x" } });
    render(<SigninForm initialEmail="busy@example.com" />);
    fireEvent.click(age());
    await submit();
    expect(screen.getByRole("alert").textContent).toMatch(/wait a while/);
    expect(screen.getByRole("button", { name: "Send sign-in link" })).toBeDefined();
  });
});
