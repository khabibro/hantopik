import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { SHELL_PAGES } from "./routes";

const PAGES = [...SHELL_PAGES.map((p) => p.path), "/practice", "/"];

for (const width of [360, 1280]) {
  for (const path of PAGES) {
    test(`axe: no serious/critical issues on ${path} at ${width}px`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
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
        `axe ${path} @${width}: ${results.passes.length} passed rules, ` +
          `${results.violations.length} violations [${results.violations.map((v) => `${v.id}:${v.impact}`).join(", ")}], ` +
          `${results.incomplete.length} incomplete [${results.incomplete.map((v) => v.id).join(", ")}]`,
      );
      expect(blocking.map((v) => `${v.id} (${v.impact}): ${v.help}`)).toEqual([]);
    });
  }
}
