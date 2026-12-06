import { expect, test } from "@playwright/test";
import { NAV_LABELS } from "./routes";
import { signIn } from "./support";

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

for (const width of [360, 768, 1280]) {
  test(`keyboard at ${width}px: skip link first, then nav links in order, with a focus ring`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/today");

    const focused = () =>
      page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        const s = el ? getComputedStyle(el) : null;
        return {
          text: el?.textContent?.trim() ?? "",
          tag: el?.tagName ?? "",
          outline: s ? `${s.outlineStyle} ${s.outlineWidth}` : "",
        };
      });

    await page.keyboard.press("Tab");
    const skip = await focused();
    expect(skip.text).toBe("Skip to content");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeInViewport();
    expect(skip.outline).toBe("solid 2px");

    for (const label of NAV_LABELS) {
      await page.keyboard.press("Tab");
      const f = await focused();
      expect(f.tag).toBe("A");
      expect(f.text).toBe(label);
      expect(f.outline).toBe("solid 2px");
    }

    // The skip link moves focus to <main id="content">.
    await page.goto("/today");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(page.locator("main#content")).toBeFocused();
  });
}
