import { expect, test } from "@playwright/test";

test("a week can be explored, edited, saved and loaded without starting a ride", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-03-03T12:00:00"));
  await page.goto("./");
  const panel = page.locator("#week-panel");
  await page.locator("#open-week").click();
  await expect(page.locator("#ride-page")).toBeHidden();
  const gallery = panel.getByRole("group", { name: "Indoor training weeks" });
  await expect(gallery.getByRole("button")).toHaveCount(4);
  const club = gallery.getByRole("button", { name: /^Club week/ });
  await expect(club).toContainText("4 rides · 150 min");
  await club.press("Enter");
  await expect(club).toHaveAttribute("aria-pressed", "true");
  await expect(panel.locator("#schedule-tue")).toHaveAttribute("datetime", "2026-03-03");
  await expect(panel.locator("#week-days .workout-profile")).toHaveCount(4);
  await expect(panel.locator("#week-label")).toHaveText("Draft week");
  await expect(panel.getByLabel("tue workout")).toHaveValue("tempo-blocks");
  await expect(panel.getByLabel("tue duration")).toBeHidden();
  await expect(panel.getByLabel("tue spice")).toBeHidden();
  await expect(page.locator("#load-today")).toBeHidden();
  await panel.getByLabel("fri workout").selectOption("recovery-ride");
  await expect(club).toHaveAttribute("aria-pressed", "false");
  await expect(panel.locator("#week-total")).toHaveText("4 rides · 140 min");
  await panel.locator("#week-save").click();
  await expect(panel.locator("#week-editor")).toBeHidden();
  await expect(panel.locator("[aria-current]")).toContainText("2 × 10 tempo");
  await expect(panel.locator("#week-strip button")).toHaveCount(4);
  await expect(panel.locator("#week-title")).toHaveText("Mar 2 – Mar 8, 2026");
  await panel.locator("#week-edit").click();
  await gallery.getByRole("button", { name: /^Race prep/ }).click();
  await expect(panel.locator("#week-total")).toHaveText("5 rides · 185 min");
  await panel.locator("#week-cancel").click();
  await expect(panel.locator("[aria-current]")).toContainText("2 × 10 tempo");
  await panel.locator("#week-edit").click();
  await panel.getByLabel("tue workout").selectOption("rest");
  await panel.locator("#week-cancel").click();
  await expect(panel.locator("[aria-current]")).toContainText("2 × 10 tempo");
  await page.reload();
  await expect(panel.locator("#week-total")).toHaveText("4 rides · 140 min");
  await expect(panel.locator("#week-today")).toHaveText("Today · 2 × 10 tempo · 40 min");
  await page.locator("#back-to-ride").click();
  await page.locator("#load-today").click();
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
  await page.locator("#open-week").click();
  await expect(page.locator("#ride-page")).toBeHidden();
  await panel.getByRole("button", { name: /^Club week/ }).click();
  await panel.locator("#week-save").click();
  await expect(panel.locator("[aria-current]")).toContainText("Rest");
  await expect(panel.locator("#week-cue")).toContainText("TUE · 2 × 10 tempo");
  await expect(panel.locator("[aria-current] button")).toHaveCount(0);
  await expect(page.locator("#load-today")).toBeHidden();
  await panel.getByRole("button", { name: /FRI.*Social ride/ }).press("Enter");
  await expect(panel).toBeHidden();
  await expect(page.locator("#session-title")).toBeFocused();
  await expect(page.locator("#session-title")).toHaveText("Social ride");
  await expect(page.locator("#start")).toBeEnabled();
  await expect(page.locator("#ride-state")).toHaveText("STANDBY");
  await page.locator("#open-week").click();
  await expect(panel.locator("#week-today")).toHaveText("Today · Rest");
  await panel.locator("#week-edit").click();
  await panel.getByLabel("mon workout").selectOption("ftp-test");
  await panel.locator("#week-save").click();
  await panel.getByRole("button", { name: /Load ride · MON/ }).click();
  await expect(page.locator("#ride-mode")).toHaveValue("resistance");
  await expect(page.locator("#ride-state")).toHaveText("STANDBY");
  await expect(page.locator("#test-guide")).toBeVisible();
});

test("dated weeks preserve edits, apply repeats only to unscheduled weeks and keep the rider connected", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-03-03T12:00:00"));
  await page.goto("./?city=Tokyo");
  const click = (id) => page.locator("#" + id).click();
  await click("connect-simulator");
  await click("open-week");
  await expect(page).toHaveURL(/city=Tokyo#plan$/);
  await page.getByRole("button", { name: /^Club week/ }).click();
  await click("week-next");
  await page.getByRole("button", { name: /^Recovery week/ }).click();
  await click("week-save");
  await click("week-current");
  await expect(page.getByLabel("tue workout")).toHaveValue("tempo-blocks");
  await click("week-save");
  await click("week-repeat");
  await click("week-next");
  await expect(page.locator("#week-label")).toHaveText("Recovery week");
  await click("week-next");
  await expect(page.locator("#week-label")).toHaveText("Club week");
  await click("week-repeat");
  await click("week-next");
  await expect(page.locator("#week-label")).toHaveText("Example week");
  await click("week-current");
  await page.getByRole("button", { name: /Load ride · FRI/ }).click();
  await expect(page).toHaveURL(/city=Tokyo$/);
  await expect(page.locator("#loaded-day")).toContainText("FRI Mar 6");
  await expect(page.locator("#load-today")).toBeHidden();
  await expect(page.locator("#start")).toBeEnabled();
  await click("start");
  await expect(page.locator("#ride-state")).toContainText("RIDING");
  await page.evaluate(() => {
    globalThis.location.hash = "plan";
  });
  await expect(page).toHaveURL(/city=Tokyo$/);
  await expect(page.locator("#week-panel")).toBeHidden();
  await click("menu-toggle");
  await click("focus-stop");
  await click("return-week");
  await expect(page.locator("#week-progress")).toHaveText("0 of 4 rides complete");
  await expect(page.locator(".pin-ride")).toHaveCount(0);
});

test("a calendar day loads its ride from the profile, with room to edit on smaller screens", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-03-03T12:00:00"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./#plan");
  const panel = page.locator("#week-panel");
  const checkWidths = async () => {
    for (const width of [390, 720, 1001, 1120, 1366]) {
      await page.setViewportSize({ width, height: 768 });
      expect(await panel.evaluate((p) => p.scrollWidth - p.clientWidth)).toBeLessThanOrEqual(1);
    }
  };
  await panel.getByRole("button", { name: /^Race prep/ }).click();
  await checkWidths();
  await panel.locator("#week-save").click();
  await checkWidths();
  const day = panel.locator("#week-strip [aria-current]");
  const profile = day.locator(".workout-profile");
  await expect(profile).toBeVisible();
  const rect = await profile.boundingBox();
  await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await expect(panel).toBeHidden();
  await expect(page.locator("#session-title")).toHaveText("Over-unders");
  await expect(page.locator("#ride-state")).toHaveText("STANDBY");
});
