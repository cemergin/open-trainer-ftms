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

test("ride finder and week planner have accessible controls, focus and contrast", async ({
  page,
}) => {
  await page.goto("./");
  await page.locator("#open-week").click();
  for (const view of ["editor", "agenda", "finder"]) {
    if (view === "agenda") await page.locator("#week-save").click();
    if (view === "finder") {
      await page.locator("#back-to-ride").click();
      await page.locator("#find-ride").click();
    }
    const { violations } = await new AxeBuilder({ page })
      .include(view === "finder" ? "#ride-finder" : "#week-panel")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      violations.flatMap((rule) =>
        rule.nodes.map((node) => [rule.id, node.target, node.failureSummary]),
      ),
    ).toEqual([]);
  }
});

test("setup, overlay and Lab use matching panel and control radii", async ({ page }) => {
  const radii = async (selector) =>
    page
      .locator(selector)
      .evaluateAll((nodes) =>
        nodes.map((node) => globalThis.getComputedStyle(node).borderTopLeftRadius),
      );
  await page.goto("./");
  const [panel, control] = await Promise.all([radii(".setup-panel"), radii("#duration")]);
  expect(panel).toEqual(["8px"]);
  expect(control).toEqual(["4px"]);
  expect(await radii(".ride-panel,.switch,.spice-controls")).toEqual(Array(3).fill(panel[0]));
  expect(await radii(".watts-input,#arcade-view,#ride-mode,#connect-real")).toEqual(
    Array(4).fill(control[0]),
  );
  await page.locator("#connect-simulator").click();
  await page.locator("#start").click();
  await page.locator("#menu-toggle").click();
  expect(await radii(".readouts,.minimap,.interval-strip,.ride-menu,#ride-options")).toEqual(
    Array(5).fill(panel[0]),
  );
  expect(await radii("#focus-pause,#focus-extend,#focus-up")).toEqual(Array(3).fill(control[0]));
  await page.locator("#focus-stop").click();
  await expect(page.locator("#summary")).toBeVisible();
  await page.goto("lab.html");
  expect(await radii(".connect-panel")).toEqual(panel);
  expect(await radii("#connect-simulator")).toEqual(control);
});

test("tool panels respond to the keyboard and respect motion preference", async ({ page }) => {
  await page.goto("./");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const panel = page.locator("#rider-settings");
  const summary = panel.locator("summary");
  await summary.press("Enter");
  await expect(page.locator("#rider-ftp")).toBeVisible();
  const motion = () =>
    panel.evaluate((node) => globalThis.getComputedStyle(node, "::details-content").animationName);
  expect(await motion()).toBe("open-panel");
  await summary.press("Space");
  await expect(page.locator("#rider-ftp")).toBeHidden();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await summary.press("Enter");
  expect(await motion()).toBe("none");
  await page.locator("#sensor-details summary").press("Enter");
  await page.locator("#editor-details summary").press("Enter");
  await page.locator("#history-title").press("Enter");
  for (const width of [1280, 950, 720, 390]) {
    await page.setViewportSize({ width, height: 720 });
    expect(await page.evaluate(() => globalThis.document.body.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  const { violations } = await new AxeBuilder({ page })
    .include(".training-tools")
    .include("#history")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    violations.flatMap((rule) => rule.nodes.map((n) => [rule.id, n.target, n.failureSummary])),
  ).toEqual([]);
});
