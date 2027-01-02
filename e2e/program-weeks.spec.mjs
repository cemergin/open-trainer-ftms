import { expect, test } from "@playwright/test";

test("a week can be explored, edited, saved and previewed without starting a ride", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-03-03T12:00:00"));
  await page.goto("./");
  const panel = page.locator("#week-panel");
  await panel.locator("summary").click();
  const gallery = panel.getByRole("group", { name: "Indoor training weeks" });
  await expect(gallery.getByRole("button")).toHaveCount(4);
  const club = gallery.getByRole("button", { name: /^Club week/ });
  await expect(club).toContainText("4 rides · 150 min");
  await club.press("Enter");
  await expect(panel.locator("#week-label")).toHaveText("Draft week");
  await expect(panel.getByLabel("tue workout")).toHaveValue("tempo-blocks");
  await expect(panel.getByLabel("tue duration")).toBeHidden();
  await expect(panel.getByLabel("tue spice")).toBeHidden();
  await expect(page.locator("#week-preview")).toBeHidden();
  await panel.getByLabel("fri workout").selectOption("recovery-ride");
  await expect(panel.locator("#week-total")).toHaveText("4 rides · 140 min");
  await panel.locator("#week-save").click();
  await expect(panel.locator("#week-editor")).toBeHidden();
  await expect(panel.locator("#week-title")).toHaveText("2 × 10 tempo · 40 min");
  await expect(panel.locator("#week-strip button")).toHaveCount(7);
  await expect(panel.locator('[aria-current="date"]')).toHaveAttribute("aria-pressed", "true");
  await panel.locator("#week-edit").click();
  await gallery.getByRole("button", { name: /^Race prep/ }).click();
  await expect(panel.locator("#week-total")).toHaveText("5 rides · 185 min");
  await panel.locator("#week-cancel").click();
  await expect(panel.locator("#week-title")).toHaveText("2 × 10 tempo · 40 min");
  await panel.locator("#week-edit").click();
  await panel.getByLabel("tue workout").selectOption("rest");
  await panel.locator("#week-cancel").click();
  await expect(panel.locator("#week-title")).toHaveText("2 × 10 tempo · 40 min");
  await page.reload();
  await expect(panel.locator("#week-total")).toHaveText("4 rides · 140 min");
  await expect(panel.locator("#week-today")).toHaveText("Today · 2 × 10 tempo · 40 min");
  await page.locator("#week-preview").click();
  await expect(page.locator("#session-title")).toHaveText("2 × 10 tempo");
  await expect(page.locator("#ride-state")).toHaveText("STANDBY");
});

test("a saved rest day shows the next ride and another day loads without moving it or starting", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-03-02T12:00:00"));
  await page.goto("./");
  await page.locator("#connect-simulator").click();
  const panel = page.locator("#week-panel");
  await panel.locator("summary").click();
  await panel.getByRole("button", { name: /^Club week/ }).click();
  await panel.locator("#week-save").click();
  await expect(panel.locator("#week-title")).toHaveText("Rest day");
  await expect(panel.locator("#week-cue")).toContainText("TUE · 2 × 10 tempo");
  await expect(panel.locator("#week-setup")).toBeHidden();
  await expect(page.locator("#week-preview")).toBeHidden();
  await panel.getByRole("button", { name: /FRI.*Social ride/ }).press("Enter");
  await expect(panel.locator("#week-title")).toHaveText("Social ride · 30 min");
  await panel.locator("#week-setup").click();
  await expect(page.locator("#session-title")).toHaveText("Social ride");
  await expect(page.locator("#start")).toBeEnabled();
  await expect(page.locator("#ride-state")).toHaveText("STANDBY");
  await expect(panel.locator("#week-today")).toHaveText("Today · Rest");
  await panel.locator("#week-edit").click();
  await panel.getByLabel("mon workout").selectOption("ftp-test");
  await panel.locator("#week-save").click();
  await panel.getByRole("button", { name: /Set up today/ }).click();
  await expect(page.locator("#ride-mode")).toHaveValue("resistance");
  await expect(page.locator("#ride-state")).toHaveText("STANDBY");
  await expect(page.locator("#test-guide")).toBeVisible();
});
