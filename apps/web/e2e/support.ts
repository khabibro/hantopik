import { execFileSync } from "node:child_process";
import path from "node:path";
import { type Page, expect } from "@playwright/test";
import { E2E_API_ENV } from "../playwright.config";

export function uniqueEmail(tag: string): string {
  return `e2e-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

/** The latest sign-in link for `email`, from the dev outbox (APP_ENV=test). */
export async function outboxLink(page: Page, email: string): Promise<string> {
  const res = await page.request.get(`/api/v1/dev/outbox?email=${encodeURIComponent(email)}`);
  expect(res.status()).toBe(200);
  const { link } = (await res.json()) as { link: string };
  expect(link).toContain("/auth/callback?token=");
  return link;
}

/** Expire every unused link for `email` directly in the e2e database (AC3). */
export function expireLinks(email: string): void {
  execFileSync("uv", ["run", "python", "scripts/e2e_db.py", "expire-links", email], {
    cwd: path.join(__dirname, "..", "..", "api"),
    env: { ...process.env, ...E2E_API_ENV },
    stdio: "pipe",
  });
}

/**
 * Sign in through the same-origin API from inside the page (so the browser stores the cookies),
 * optionally completing onboarding. Returns the email used.
 */
export async function signIn(
  page: Page,
  opts: { onboard?: "none" | "profile" | "all"; email?: string } = {},
): Promise<string> {
  const email = opts.email ?? uniqueEmail("user");
  const onboard = opts.onboard ?? "all";
  if (!page.url().startsWith("http")) await page.goto("/signin");
  await page.evaluate(
    async ({ email, onboard }) => {
      const headers = { "Content-Type": "application/json", "X-Requested-With": "hantopik" };
      const call = async (p: string, body: unknown, method = "POST") => {
        const r = await fetch(`/api/v1${p}`, { method, headers, body: JSON.stringify(body) });
        if (!r.ok) throw new Error(`${method} ${p} -> ${r.status} ${await r.text()}`);
        return r.json();
      };
      await call("/auth/magic-link", { email, age_18_plus: true });
      const out = await (await fetch(`/api/v1/dev/outbox?email=${encodeURIComponent(email)}`)).json();
      await call("/auth/verify", { token: new URL(out.link).searchParams.get("token") });
      if (onboard === "none") return;
      await call("/me/profile", { target_writing: 60, minutes_per_day: 30 }, "PUT");
      if (onboard === "profile") return;
      for (const kind of ["terms", "ai_processing_overseas"]) {
        await call("/me/consents", { kind, version: "draft-1", granted: true });
      }
    },
    { email, onboard },
  );
  return email;
}
