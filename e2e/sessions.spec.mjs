import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("session library previews actual interval watts and keeps FTP changes explicit", async ({
  page,
}) => {
  await page.goto("./");
  await page.locator("#connect-simulator").click();
  await page.locator("#rider-settings summary").click();
  await page.locator("#rider-ftp").fill("215");
  await page.locator("#save-ftp").click();
  await page.locator("#sessions").click();
  const library = page.locator("#session-library");
  await expect(library.locator("button[data-session]")).toHaveCount(8);
  await page.keyboard.press("Escape");
  await expect(page.locator("#sessions")).toBeFocused();
  await page.locator("#sessions").press("Enter");
  await library.getByRole("button", { name: /2 on \/ 2 off/ }).click();
  await expect(page.locator("#session-title")).toBeFocused();
  await expect(page.locator("#ride-state")).toHaveText("STANDBY");
  await expect(page.locator("#session-power")).toHaveValue("100");
  await expect(page.locator("#peak-value")).toHaveText("110 W");
  await page.locator("#session-ftp").click();
  await expect(page.locator("#session-power")).toHaveValue("215");
  await expect(page.locator("#session-hint")).toContainText("237 W peak");
  await page.locator("#session-power").fill("601");
  await expect(page.locator("#start")).toBeDisabled();
  await page.locator("#session-power").fill("180");
  await expect(page.locator("#start")).toBeEnabled();
  await page.locator("#session-set").click();
  await expect(page.locator("#session-steps li")).toHaveCount(12);
  await expect(page.locator("#session-steps li").filter({ hasText: "198 W" })).toHaveCount(5);
  await expect(page.locator("#workout-profile .profile-block")).toHaveCount(12);
  await page.locator("#clear-custom").click();
  await expect(page.locator("#workout-options")).toBeVisible();
  await page.locator("#sessions").click();
  await page.locator("#plan-week").click();
  await expect(page.locator("#week-panel")).toHaveAttribute("open", "");
  await page.reload();
  await expect(page.locator("#rider-ftp")).toHaveValue("215");
});

test("search finds training language and switching away from a test restores ride control", async ({
  page,
}) => {
  await page.goto("./");
  await page.locator("#ride-mode").selectOption("terrain");
  for (const [term, name] of [
    ["FTP", "FTP test"],
    ["2 by 2", "2 on / 2 off"],
    ["social", "Social ride"],
    ["recovery", "Recovery ride"],
  ]) {
    await page.locator("#find-ride").click();
    await page.locator("#ride-query").fill(term);
    await page.locator("#ride-results").getByText(name, { exact: true }).click();
    await expect(page.locator("#session-title")).toHaveText(name);
    await expect(page.locator("#ride-mode")).toHaveValue(term === "FTP" ? "resistance" : "terrain");
    await expect(page.locator("#session-power")).toBeHidden();
  }
});

test("FTP practice survives a reload without allowing ERG, edits, skips or an estimate", async ({
  page,
}) => {
  await page.goto("./");
  await page.locator("#connect-simulator").click();
  await page.locator("#sessions").click();
  await page.locator("#session-list [data-session=ftp-test]").click();
  await expect(page.locator("#session-steps")).toContainText("20 min time trial");
  await expect(page.locator("#ride-mode")).toBeDisabled();
  await expect(page.locator("#edit-current")).toBeDisabled();
  await expect(page.locator("#start")).toHaveText("Start FTP test →");
  const power = page.getByLabel("Power source", { exact: false }).first();
  await page.locator("summary").filter({ hasText: "Sensors" }).click();
  await power.selectOption("none");
  await expect(page.locator("#start")).toBeDisabled();
  await expect(page.locator("#action-hint")).toContainText("Power source");
  await power.selectOption("external");
  await expect(page.locator("#start")).toBeDisabled();
  await power.selectOption("trainer");
  await expect(page.locator("#start")).toBeEnabled();
  await page.locator("#start").click();
  await expect(page.locator("#ride-state")).toContainText("RIDING");
  await expect(page.locator("#elapsed")).toHaveText(/00:0[1-9]/);
  await expect(page.locator("#focus-extend")).toBeHidden();
  await page.keyboard.press("p");
  await expect(page.locator("#ride-state")).toHaveText("PAUSED");
  await page.reload();
  await page.locator("#restore-ride").click();
  await expect(page.locator("#ride-state")).toHaveText("PAUSED");
  await expect(page.locator("#ride-mode")).toHaveValue("resistance");
  await expect(page.locator("#skip-interval")).toBeHidden();
  await expect(page.locator("#extend-ride")).toBeHidden();
  await page.locator("#stop").click();
  await expect(page.locator("#ftp-result")).toContainText("No FTP estimate");
  await page.locator("#review-result").click();
  await expect(page.locator("#analysis-ftp-result")).toContainText("No FTP estimate");
  await expect(page.locator("#rider-ftp")).toHaveValue("");
});

test("training sessions are accessible on a short screen", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 720 });
  await page.goto("./");
  await page.locator("#sessions").click();
  for (const selector of ["#session-library", "#session-preview"]) {
    if (selector === "#session-preview")
      await page.locator("#session-list [data-session=base]").click();
    const { violations } = await new AxeBuilder({ page })
      .include(selector)
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      violations.flatMap((rule) =>
        rule.nodes.map((node) => [rule.id, node.target, node.failureSummary]),
      ),
    ).toEqual([]);
  }
});

test("a lower saved FTP bounds new sessions and historical zones survive profile edits", async ({
  page,
}) => {
  await page.goto("./");
  const ftp = page.locator("#rider-ftp");
  await page.locator("#rider-settings summary").click();
  await ftp.fill("85");
  await page.locator("#save-ftp").click();
  await page.locator("#connect-simulator").click();
  await page.locator("#sessions").click();
  await page.locator("#session-list [data-session=two-two]").click();
  await expect(page.locator("#session-power")).toHaveValue("85");
  await expect(page.locator("#peak-value")).toHaveText("94 W");
  await page.locator("#start").click();
  await expect(page.locator("#elapsed")).toHaveText(/00:0[1-9]/);
  await page.keyboard.press("p");
  await page.locator("#stop").click();
  await expect(page.locator("#new-ride")).toBeEnabled();
  await page.locator("#new-ride").click();
  await ftp.fill("170");
  await page.locator("#save-ftp").click();
  await page.reload();
  await expect(ftp).toHaveValue("170");
  await page.locator("#history-title").click();
  await page.locator(".history-row summary").click();
  await expect(page.locator(".history-detail")).toContainText("FTP at start 85 W");
  await page.locator(".history-row").getByRole("button", { name: "Analyze" }).click();
  await expect(page.locator("#analysis-ftp")).toHaveValue("85");
  await expect(page.locator("#analysis-note")).toContainText("Zones based on 85 W FTP");
});
