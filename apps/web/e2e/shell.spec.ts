import path from "node:path";
import { expect, test } from "@playwright/test";
import { NAV_LABELS, SHELL_PAGES, WIDTHS } from "./routes";
import { signIn } from "./support";

// The shell needs a signed-in, onboarded user (P1.7).
test.beforeEach(async ({ page }) => {
  await signIn(page);
});

const SCREENSHOTS = path.join(__dirname, "screenshots");

for (const width of WIDTHS) {
  for (const p of SHELL_PAGES) {
    test(`${p.path} renders at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(p.path);

      await expect(page.getByRole("heading", { level: 1, name: p.h1 })).toBeVisible();

      const nav = page.getByRole("navigation", { name: "Main" });
      await expect(nav).toBeVisible();
      const links = nav.getByRole("link");
      await expect(links).toHaveCount(4);
      for (const label of NAV_LABELS) {
        await expect(nav.getByRole("link", { name: label })).toBeVisible();
      }
      await expect(nav.getByRole("link", { name: p.label })).toHaveAttribute("aria-current", "page");
      await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);

      // Layout per breakpoint.
      const navBox = (await nav.boundingBox())!;
      if (width < 768) {
        expect(navBox.y + navBox.height).toBeCloseTo(800, 0); // pinned to the bottom
        expect(navBox.width).toBe(width);
        for (const box of await Promise.all((await links.all()).map((l) => l.boundingBox()))) {
          expect(box!.height).toBeGreaterThanOrEqual(44);
          expect(box!.width).toBeGreaterThanOrEqual(44);
        }
        await expect(nav.getByText("Today", { exact: true })).toBeVisible();
      } else {
        expect(navBox.x).toBe(0); // left rail
        expect(navBox.height).toBeGreaterThanOrEqual(800 - 1);
        expect(navBox.width).toBeLessThan(width / 4);
        const labelVisible = await nav.getByText("Today", { exact: true }).isVisible();
        // sr-only labels report as visible; check rendered size instead.
        const labelBox = await nav.getByText("Today", { exact: true }).boundingBox();
        const shown = labelVisible && (labelBox?.width ?? 0) > 1;
        expect(shown).toBe(width >= 1280);
      }

      // Content does not sit under the nav and is centred with a max width at ≥1280.
      const h1Box = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
      if (width >= 768) expect(h1Box.x).toBeGreaterThanOrEqual(navBox.x + navBox.width);
      if (width >= 1280) {
        const content = (await page.locator("#content > div").boundingBox())!;
        const mainBox = (await page.locator("#content").boundingBox())!;
        expect(content.width).toBeLessThanOrEqual(768);
        const left = content.x - mainBox.x;
        const right = mainBox.x + mainBox.width - (content.x + content.width);
        expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
      }

      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: document.scrollingElement!.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(innerWidth);

      await page.screenshot({
        path: path.join(SCREENSHOTS, `${p.path.slice(1)}-${width}.png`),
        fullPage: true,
      });
    });
  }
}

test("Practice is hidden from the nav but reachable, with a Coming soon note", async ({ page }) => {
  await page.goto("/practice");
  await expect(page.getByRole("heading", { level: 1, name: "Practice" })).toBeVisible();
  await expect(page.getByText("Coming soon", { exact: false })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link")).toHaveCount(4);
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(0);
});

test("home page sits outside the shell and links to /today", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await page.getByRole("link", { name: "Open the app" }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible();
});

test("Pretendard is self-hosted and applied", async ({ page }) => {
  const external: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("http://localhost")) external.push(r.url());
  });
  await page.goto("/today");
  await page.evaluate(() => document.fonts.ready);
  const family = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(family).toMatch(/pretendard/i);
  const loaded = await page.evaluate(() =>
    [...document.fonts].some((f) => /pretendard/i.test(f.family) && f.status === "loaded"),
  );
  expect(loaded).toBe(true);
  const { lineHeight, fontSize, wordBreak } = await page.evaluate(() => {
    const s = getComputedStyle(document.body);
    return { lineHeight: s.lineHeight, fontSize: s.fontSize, wordBreak: s.wordBreak };
  });
  expect(fontSize).toBe("16px");
  expect(parseFloat(lineHeight)).toBeCloseTo(16 * 1.7, 1);
  expect(wordBreak).toBe("keep-all");
  expect(external).toEqual([]);
});
