import { expect, test } from "@playwright/test";
import { captureCoaching } from "./coaching.mjs";

test("coaching follows the rider while Space, P, D and Escape retain their jobs", async ({
  page,
}) => {
  await captureCoaching(page);
  await page.goto("./");
  const audio = page.locator("#audio-cues");
  const speech = page.locator("#spoken-cues");
  const state = page.locator("#ride-state");
  await expect(audio).toBeInViewport();
  await expect(speech).toBeInViewport();
  await speech.check();
  await page.locator("#connect-simulator").click();
  await page.locator("#start").click();
  await expect(state).toContainText("RIDING");
  await expect.poll(() => page.evaluate(() => globalThis.spoken.length)).toBeGreaterThan(0);
  await expect(page.locator("#focus-left")).toContainText("Step");
  await expect(page.locator("#focus-total")).toContainText("Ride");
  await page.locator("#menu-toggle").click();
  await expect(speech).toBeChecked();
  await page.getByText("Audio cues", { exact: true }).click();
  await expect(audio).toBeFocused();
  await expect(audio).toBeChecked();
  await expect(page.locator("#cue-options")).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("Space");
  await expect(audio).not.toBeChecked();
  await expect(speech).toBeChecked();
  await expect(state).toContainText("RIDING");
  await page.keyboard.press("d");
  await speech.uncheck();
  await expect(speech).toBeFocused();
  await page.keyboard.press("p");
  await expect(state).toHaveText("PAUSED");
  await expect(page.locator("#start")).toBeInViewport();
  await page.keyboard.press("p");
  await expect(state).toContainText("RIDING");
  await audio.check();
  await expect(audio).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(state).toHaveText("PAUSED");
  await page.keyboard.press("d");
  await expect(page.locator("#focus-pause")).toHaveText("Resume");
  await page.locator("#menu-toggle").click();
  await expect(speech).not.toBeChecked();
  await expect(audio).toBeChecked();
  await page.locator("#focus-stop").click();
});

test("the guided demo runs independently of the selected workout and restores visibly paused", async ({
  page,
}) => {
  await page.goto("./");
  const options = page.locator("#workout-options");
  await options.getByText("Five efforts", { exact: true }).click();
  await page.locator("label:has(#spice-hot)").click();
  for (const goal of ["Easy", "Saved"]) {
    await page.locator("#setup-goals").getByText(goal, { exact: true }).click();
    await expect(page.locator("#start")).toContainText("Start Five efforts · Hot");
    await expect(page.locator("#setup-status")).toContainText("Five efforts");
  }
  await page.locator("#guided-demo").click();
  await expect(page.locator("#focus-name")).toHaveText("Green means on target");
  await expect(page.locator("#focus-count")).toContainText("DEMO");
  await expect(page.locator("#elapsed")).toHaveText(/00:0[1-9]/);
  await page.keyboard.press("-");
  await expect(page.locator("#target")).toHaveText("95");
  await page.keyboard.press("p");
  await expect(page.locator("#ride-state")).toHaveText("PAUSED");
  await page.locator("#history-title").scrollIntoViewIfNeeded();
  await page.reload();
  await expect(page.locator("#restore-ride")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#archive-recovery")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#guided-demo")).toBeHidden();
  await expect(page.locator("#start")).toBeDisabled();
  await page.locator("#recovery-link").click();
  await expect(page.locator("#recovery")).toBeInViewport({ ratio: 1 });
  await page.locator("#restore-ride").click();
  await expect(page.locator("#ride-state")).toHaveText("PAUSED");
  await expect(page.locator("#target")).toHaveText("95");
  await page.locator("#stop").click();
});

test("Today opens a saved workout without starting, and suggestions preserve duration and Spice", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-03-03T12:00:00"));
  await page.goto("./");
  const panel = page.locator("#week-panel");
  await page.locator("#base-power").fill("140");
  await page.locator("#open-week").click();
  await expect(panel.locator("#week-label")).toHaveText("Example week");
  await expect(panel.locator("#week-today")).not.toContainText("Today");
  await panel.getByLabel("tue duration").selectOption("40");
  await panel.getByLabel("tue spice").selectOption("hot");
  await page.locator("#week-goal").selectOption("climbing");
  await page.locator("#week-draft").click();
  await expect(page.locator("#load-today")).toBeHidden();
  await page.locator("#week-save").click();
  await expect(page.locator("#week-today")).toContainText("Today · Rolling hills · 40 min");
  await page.locator("#back-to-ride").click();
  await page.locator("#load-today").click();
  await expect(page.locator("#duration")).toHaveValue("40");
  await expect(page.locator("#step-name")).toContainText("Rolling hills · Hot");
  await expect(page.locator("#base-power")).toHaveValue("140");
  await expect(page.locator("#ride-state")).toHaveText("STANDBY");
});
