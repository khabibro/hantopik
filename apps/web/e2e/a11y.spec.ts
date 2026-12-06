import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { type Page, type TestInfo, expect, test } from "@playwright/test";
import { SHELL_PAGES } from "./routes";
import { signIn, uniqueEmail } from "./support";

async function checkAxe(page: Page, info: TestInfo, label: string) {
  await page.evaluate(() => document.fonts.ready);
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  await info.attach("axe-summary", {
    body: JSON.stringify({
      passes: results.passes.length,
      violations: results.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
      incomplete: results.incomplete.map((v) => v.id),
    }),
    contentType: "application/json",
  });
  console.log(
    `axe ${label}: ${results.passes.length} passed rules, ` +
      `${results.violations.length} violations [${results.violations.map((v) => `${v.id}:${v.impact}`).join(", ")}], ` +
      `${results.incomplete.length} incomplete [${results.incomplete.map((v) => v.id).join(", ")}]`,
  );
  expect(blocking.map((v) => `${v.id} (${v.impact}): ${v.help}`)).toEqual([]);
}

// "none": signed out. "profile": signed in, no profile yet. "consent": profile, no consents.
type Session = "none" | "profile" | "consent" | "all";
const PAGES: { path: string; session: Session; h1: string }[] = [
  ...SHELL_PAGES.map((p) => ({ path: p.path, session: "all" as const, h1: p.h1 })),
  { path: "/practice", session: "all", h1: "Practice" },
  { path: "/", session: "none", h1: "HanTopik" },
  { path: "/signin", session: "none", h1: "Sign in" },
  { path: "/start/profile", session: "profile", h1: "Your exam" },
  { path: "/start/consent", session: "consent", h1: "Your consent" },
  { path: "/auth/callback?token=not-a-token", session: "none", h1: "This link does not work" },
];

for (const width of [360, 1280]) {
  for (const p of PAGES) {
    test(`axe: no serious/critical issues on ${p.path} at ${width}px`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 800 });
      if (p.session !== "none") {
        await signIn(page, { onboard: p.session === "profile" ? "none" : p.session === "consent" ? "profile" : "all" });
      }
      await page.goto(p.path);
      await expect(page.getByRole("heading", { level: 1, name: p.h1 })).toBeVisible();
      await checkAxe(page, info, `${p.path} @${width}`);
      // Works at 360 px: nothing scrolls sideways.
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: document.scrollingElement!.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
      if (p.session !== "all" && p.path !== "/") {
        const name = p.path.split("?")[0].slice(1).replaceAll("/", "-");
        await page.screenshot({ path: path.join(__dirname, "screenshots", `${name}-${width}.png`), fullPage: true });
      }
    });
  }

  test(`axe: /signin "Check your email" and resend states at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/signin");
    await page.getByLabel("Email").fill(uniqueEmail("axe"));
    await page.getByRole("checkbox", { name: "I am 18 or older" }).check();
    await page.getByRole("button", { name: "Send sign-in link" }).click();
    await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
    await checkAxe(page, info, `/signin sent @${width}`);

    // Invalid-field state.
    await page.goto("/signin");
    await page.getByRole("button", { name: "Send sign-in link" }).click();
    await expect(page.getByText("Enter your email address.")).toBeVisible();
    await checkAxe(page, info, `/signin errors @${width}`);
  });
}
