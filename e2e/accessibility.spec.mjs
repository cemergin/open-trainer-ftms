import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

for (const path of ["./", "guide.html", "lab.html"]) {
  test("accessible controls and contrast on " + path, async ({ page }) => {
    await page.goto(path);
    await page.evaluate(() => globalThis.document.fonts.ready);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const failures = results.violations.flatMap((rule) =>
      rule.nodes.map((node) => [rule.id, node.target, node.failureSummary]),
    );
    expect(failures).toEqual([]);
  });
}
