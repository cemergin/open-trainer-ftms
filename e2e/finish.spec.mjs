import { expect, test } from "@playwright/test";

for (const reducedMotion of ["no-preference", "reduce"]) {
  test(`the finish celebrates once and saves effort with motion set to ${reducedMotion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
    await page.clock.pauseAt(new Date("2026-01-01T00:00:30Z"));
    await page.goto("./?city=Tokyo");
    await page.locator("#guided-demo").click();
    await expect(page.locator("#ride-state")).toContainText("RIDING");
    for (let i = 0; i < 10; i++) await page.clock.fastForward(3000);
    await expect(page.locator("#summary-label")).toHaveText("SAVED ON THIS DEVICE");
    await expect(page.locator("#summary-detail")).toContainText("Workout complete");
    await expect(page.locator("#finish-cheer")).toContainText("ready to roll");
    await expect(page.locator("#finish-location")).toContainText(/Tokyo/i);
    const paper = page.locator("#finish-confetti i");
    if (reducedMotion === "reduce") {
      await expect(paper).toHaveCount(0);
      await expect(page.locator("#finish-city")).toHaveCSS("animation-name", "none");
    } else {
      await expect(paper.first()).toHaveCSS("animation-name", "confetti");
      await expect(page.locator("#finish-city")).toHaveCSS("animation-name", "arrival");
    }
    await page.locator("#effort-value").focus();
    await page.locator("#effort-value").selectOption("5");
    await expect(page.locator("#effort-saved")).toHaveText("Saved");
    await expect(page.locator("#effort-value")).toBeFocused();
    await page.reload();
    await expect(page.locator("#finish-photo")).toBeHidden();
    await page.locator("#history-title").click();
    await page.locator(".history-row summary").first().click();
    await expect(page.locator("#ride-history")).toContainText("Effort 5/10");
    await expect(page.getByRole("button", { name: "Ride again" })).toHaveCount(0);
  });
}
