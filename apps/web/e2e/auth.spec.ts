import { expect, test } from "@playwright/test";
import { expireLinks, outboxLink, signIn, uniqueEmail } from "./support";

const CSRF = { "X-Requested-With": "hantopik" };

test("J1: sign in → link from the dev outbox → profile → consent → /today", async ({ page }) => {
  const email = uniqueEmail("j1");

  await page.goto("/signin");
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("checkbox", { name: "I am 18 or older" }).check();
  await page.getByRole("button", { name: "Send sign-in link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  // APP_ENV=test: the dev-only outbox hint is for local only.
  await expect(page.getByRole("link", { name: "Open the dev outbox" })).toHaveCount(0);

  await page.goto(await outboxLink(page, email));
  await expect(page).toHaveURL(/\/start\/profile$/);
  await expect(page.getByRole("heading", { level: 1, name: "Your exam" })).toBeVisible();
  await expect(page.getByText("TOPIK II PBT")).toBeVisible();

  // Range validation happens before anything is sent.
  await page.getByLabel("Target writing score (0–100)").fill("150");
  await page.getByLabel("Minutes per day (10–240)").fill("30");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Enter a whole number from 0 to 100.")).toBeVisible();
  await expect(page.getByLabel("Target writing score (0–100)")).toBeFocused();

  await page.getByLabel("Exam date").fill("2027-04-12");
  await page.getByLabel("Target writing score (0–100)").fill("70");
  await page.getByLabel("Interface language").selectOption("ko");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page).toHaveURL(/\/start\/consent$/);
  await expect(page.getByRole("heading", { level: 1, name: "Your consent" })).toBeVisible();
  await expect(page.getByRole("note")).toContainText("DRAFT");
  await expect(page.getByText(/Your essays are sent to .+ in .+ to generate feedback\./)).toBeVisible();
  const research = page.getByRole("checkbox", { name: /research use/ });
  await expect(research).not.toBeChecked(); // optional, default OFF

  // Required items are enforced.
  await page.getByRole("button", { name: "Agree and continue" }).click();
  await expect(page.getByText("This item is required to continue.").first()).toBeVisible();

  await page.getByRole("checkbox", { name: /Terms of Service/ }).check();
  await page.getByRole("checkbox", { name: /processed outside my country/ }).check();
  await page.getByRole("button", { name: "Agree and continue" }).click();

  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible();

  // The account menu shows the email.
  await page.getByText("Account", { exact: true }).click();
  await expect(page.getByText(email)).toBeVisible();

  // What was stored.
  const me = await page.evaluate(async () => (await fetch("/api/v1/me")).json());
  expect(me.user.email).toBe(email);
  expect(me.profile).toMatchObject({
    exam_format: "TOPIK_II_PBT",
    exam_date: "2027-04-12",
    target_writing: 70,
    minutes_per_day: 30,
    ui_language: "ko",
  });
  expect(me.consents.terms).toMatchObject({ version: "draft-1", granted: true });
  expect(me.consents.ai_processing_overseas).toMatchObject({ version: "draft-1", granted: true });
  expect(me.consents.research_use).toMatchObject({ version: "draft-1", granted: false });

  // Sign out → back to /signin; the shell is closed again.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/signin$/);
  await page.goto("/today");
  await expect(page).toHaveURL(/\/signin\?next=%2Ftoday$/);
});

test("AC3: an expired link shows the resend state with the email prefilled", async ({ page }) => {
  const email = uniqueEmail("expired");
  await page.goto("/signin");
  const res = await page.request.post("/api/v1/auth/magic-link", {
    data: { email, age_18_plus: true },
  });
  expect(res.status()).toBe(202);
  const link = await outboxLink(page, email);
  expireLinks(email);

  await page.goto(link);
  await expect(page.getByRole("heading", { level: 1, name: "This link has expired" })).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue(email);

  // Resend works from here.
  await page.getByRole("checkbox", { name: "I am 18 or older" }).check();
  await page.getByRole("button", { name: "Send sign-in link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  const fresh = await outboxLink(page, email);
  expect(fresh).not.toBe(link);
  await page.goto(fresh);
  await expect(page).toHaveURL(/\/start\/profile$/);
});

test("a used link shows the resend state", async ({ page, browser }) => {
  const email = uniqueEmail("used");
  await page.goto("/signin");
  await page.request.post("/api/v1/auth/magic-link", { data: { email, age_18_plus: true } });
  const link = await outboxLink(page, email);
  await page.goto(link);
  await expect(page).toHaveURL(/\/start\/profile$/);

  const other = await browser.newPage();
  await other.goto(link);
  await expect(other.getByRole("heading", { level: 1, name: "This link was already used" })).toBeVisible();
  await expect(other.getByLabel("Email")).toHaveValue(email);
  await other.close();
});

test("unauthenticated visits to the shell and onboarding redirect to /signin", async ({ page }) => {
  for (const path of ["/today", "/write", "/start/profile", "/start/consent"]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/signin\\?next=${encodeURIComponent(path)}$`));
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
  }
  // A forged session cookie is not enough.
  await page.context().addCookies([
    { name: "ht_access", value: "forged", url: page.url() },
  ]);
  await page.goto("/today");
  await expect(page).toHaveURL(/\/signin\?next=%2Ftoday$/);
});

test("`next` survives sign-in and onboarding", async ({ page }) => {
  const email = uniqueEmail("next");
  await page.goto("/progress");
  await expect(page).toHaveURL(/\/signin\?next=%2Fprogress$/);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("checkbox", { name: "I am 18 or older" }).check();
  await page.getByRole("button", { name: "Send sign-in link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.goto(await outboxLink(page, email));
  await expect(page).toHaveURL(/\/start\/profile\?next=%2Fprogress$/);
  await page.getByLabel("Target writing score (0–100)").fill("50");
  await page.getByLabel("Minutes per day (10–240)").fill("20");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/start\/consent\?next=%2Fprogress$/);
  await page.getByRole("checkbox", { name: /Terms of Service/ }).check();
  await page.getByRole("checkbox", { name: /processed outside my country/ }).check();
  await page.getByRole("button", { name: "Agree and continue" }).click();
  await expect(page).toHaveURL(/\/progress$/);
});

test("the shell sends a signed-in user without a profile to onboarding", async ({ page }) => {
  await signIn(page, { onboard: "none" });
  await page.goto("/today");
  await expect(page).toHaveURL(/\/start\/profile$/);
  await signIn(page, { onboard: "profile" });
  await page.goto("/today");
  await expect(page).toHaveURL(/\/start\/consent$/);
});

test("an expired access cookie is refreshed silently once", async ({ page, context }) => {
  await signIn(page);
  const before = (await context.cookies()).find((c) => c.name === "ht_refresh")?.value;
  await context.clearCookies({ name: "ht_access" });
  await page.goto("/today");
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible();
  const cookies = await context.cookies();
  expect(cookies.find((c) => c.name === "ht_access")).toBeDefined();
  const after = cookies.find((c) => c.name === "ht_refresh")?.value;
  expect(after).toBeDefined();
  expect(after).not.toBe(before); // rotated
  const httpOnly = cookies.filter((c) => c.name.startsWith("ht_")).every((c) => c.httpOnly);
  expect(httpOnly).toBe(true);
});

test("the sign-in form shows a friendly wait message when rate limited", async ({ page }) => {
  const email = uniqueEmail("busy");
  await page.goto("/signin");
  for (let i = 0; i < 5; i++) {
    const r = await page.request.post("/api/v1/auth/magic-link", { data: { email, age_18_plus: true } });
    expect(r.status()).toBe(202);
  }
  await page.getByLabel("Email").fill(email);
  await page.getByRole("checkbox", { name: "I am 18 or older" }).check();
  await page.getByRole("button", { name: "Send sign-in link" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "wait a while" })).toBeVisible();
});

test("cookie-authenticated writes without the CSRF header are refused", async ({ page }) => {
  await signIn(page);
  const status = await page.evaluate(async () => {
    const r = await fetch("/api/v1/me/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_writing: 1 }),
    });
    return r.status;
  });
  expect(status).toBe(403);
  const ok = await page.request.put("/api/v1/me/profile", {
    data: { target_writing: 2 },
    headers: CSRF,
  });
  expect(ok.status()).toBe(200);
});
