import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

async function checkDialog(page, id) {
  const { violations } = await new AxeBuilder({ page })
    .include("#" + id)
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(violations.flatMap((v) => v.nodes.map((n) => [v.id, n.target, n.failureSummary]))).toEqual(
    [],
  );
}
test("a four-week block survives reload and keeps scheduled dates on a second pass", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-03-03T12:00:00"));
  await page.goto("./");
  const id = (name) => page.locator("#" + name);
  await id("open-week").click();
  await id("open-program").click();
  await id("program-goal").selectOption("climbing");
  await expect(id("program-start")).toHaveValue("2026-03-09");
  await expect(id("program-weeks").locator(".program-row")).toHaveCount(4);
  await checkDialog(page, "program");
  await id("program-save").click();
  await expect(id("week-title")).toContainText("Mar 9");
  await expect(id("week-total")).toHaveText("3 rides · 65 min");
  await page.reload();
  await expect(id("week-current")).toBeDisabled();
  await id("open-program").click();
  await expect(id("program-save")).toBeDisabled();
  await expect(id("program-weeks").getByText("Keep existing")).toHaveCount(4);
  await page.keyboard.press("Escape");
  for (let i = 0; i < 4; i++) await id("week-next").click();
  await expect(id("week-total")).toHaveText("2 rides · 30 min");
  await expect(id("week-label")).toContainText("Recover");
});

const plan = {
  name: "Steady ride",
  referenceWatts: 100,
  seconds: 1800,
  steps: [
    { name: "Warm up", seconds: 300, watts: 60, effort: "easy" },
    { name: "Find your rhythm", seconds: 1200, watts: 100, effort: "steady" },
    { name: "Cool down", seconds: 300, watts: 50, effort: "easy" },
  ],
};
function recording(simulator) {
  const watts = simulator ? 100 : 150;
  return {
    version: 1,
    name: plan.name,
    startedAt: simulator ? "2026-02-23T12:00:00Z" : "2026-02-27T12:00:00Z",
    completed: true,
    simulator,
    seconds: 1800,
    controlMode: "erg",
    plan,
    referenceWatts: 100,
    averagePower: watts,
    distanceKm: 12,
    workKj: watts * 1.8,
    samples: Array.from({ length: 1800 }, (_, i) => ({
      seconds: i + 1,
      watts,
      target: 100,
      plannedTarget: 100,
      cadence: 90,
      speed: 24,
      distanceKm: (i + 1) / 150,
    })),
  };
}
test("local progress separates trainer from demo and a matching arcade ghost tracks a demo", async ({
  page,
}) => {
  const data = JSON.stringify({
    version: 2,
    rides: [recording(false), recording(true)],
    checkpoint: null,
  });
  await page.addInitScript(
    (value) => globalThis.localStorage.setItem("open-trainer:rides:v2", value),
    data,
  );
  await page.goto("./");
  const id = (name) => page.locator("#" + name);
  await id("open-week").click();
  await id("progress-week").click();
  await expect(id("progress-totals")).toContainText("1 ride · 30 min");
  await expect(id("power-records").getByText("150 W")).toHaveCount(4);
  await expect(id("badges")).toContainText("Roll out");
  await id("progress-metric").selectOption("power");
  await checkDialog(page, "progress");
  await page.keyboard.press("Escape");
  await id("back-to-ride").click();
  await id("arcade-view").click();
  await id("pb-toggle").click();
  await expect(id("pb-toggle")).toHaveAttribute("aria-pressed", "false");
  await id("pb-toggle").click();
  await id("connect-simulator").click();
  await id("start").click();
  await expect(id("pb-gap")).toBeVisible();
  await expect(id("pb-gap")).toContainText("PB ·");
  await id("dashboard-view").click();
  for (const layout of ["charts", "digits", "balanced"]) {
    await id("quick-layout").selectOption(layout);
    await expect(page.locator("body")).toHaveAttribute("data-layout", layout);
    await expect(id("display-layout")).toHaveValue(layout);
    await expect(id("stop")).toBeInViewport({ ratio: 1 });
    await expect(id("power")).toBeVisible();
  }
  await id("quick-layout").selectOption("charts");
  await id("stop").click();
  await page.reload();
  await expect(id("display-layout")).toHaveValue("charts");
});

test("a high effort offers a draft and discard preserves next week's scheduled program", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-03-03T12:00:00"));
  const completed = {
    ...recording(false),
    startedAt: "2026-03-03T09:00:00Z",
    effortRating: 9,
    plannedSlot: "2026-03-07/endurance/30/classic",
  };
  await page.addInitScript(
    (value) => globalThis.localStorage.setItem("open-trainer:rides:v2", value),
    JSON.stringify({ version: 2, rides: [completed], checkpoint: null }),
  );
  await page.goto("./");
  const id = (name) => page.locator("#" + name);
  await id("open-week").click();
  await id("open-program").click();
  await id("program-start").selectOption("2026-03-02");
  await id("program-save").click();
  await expect(id("week-progress")).toContainText("1 of 3");
  await expect(id("adapt-copy")).toContainText("8/10");
  await id("adapt-apply").click();
  await expect(id("week-label")).toHaveText("Draft week");
  await expect(page.getByLabel("sat workout")).toHaveValue("recovery");
  await id("week-cancel").click();
  await expect(id("week-total")).toContainText("75 min");
  await expect(id("week-label")).toContainText("Build");
  await id("week-prev").click();
  await id("adapt-apply").click();
  await id("week-save").click();
  await expect(id("week-total")).toContainText("60 min");
  await page.reload();
  await id("week-next").click();
  await expect(id("week-label")).toHaveText("Easy reset");
});

async function openLog(page, rides) {
  await page.clock.setFixedTime(new Date("2026-03-03T12:00:00"));
  await page.addInitScript(
    (value) => {
      if (!globalThis.localStorage.getItem("open-trainer:rides:v2"))
        globalThis.localStorage.setItem("open-trainer:rides:v2", value);
    },
    JSON.stringify({ version: 2, rides, checkpoint: null }),
  );
  await page.goto("./");
  await page.locator("#open-week").click();
}
test("workout log shares history, effort, completion and draft scheduling across reloads", async ({
  page,
}) => {
  const id = (name) => page.locator("#" + name);
  const ride = { ...recording(false), startedAt: "2026-03-03T10:00:00Z" };
  const partial = {
    ...ride,
    completed: false,
    startedAt: "2026-03-02T12:00:00Z",
    seconds: 300,
    samples: ride.samples.slice(0, 300),
    distanceKm: 2,
  };
  await openLog(page, [ride, partial, { ...recording(true), startedAt: "2026-03-03T11:00:00Z" }]);
  await page.getByLabel("tue duration").selectOption("30");
  await id("week-save").click();
  await expect(id("log-total")).toContainText("2 rides · 35 min · 14.0 km");
  await expect(id("log-rows")).toContainText("Partial ride");
  await checkDialog(page, "week-log");
  await id("log-rows").getByText("Workout complete").click();
  const row = page.locator('.history-row[data-started-at="' + ride.startedAt + '"]');
  await expect(row).toHaveAttribute("open", "");
  await row.getByLabel("Effort").selectOption("9");
  await expect(row).toContainText("Effort 9/10");
  await row.getByRole("button", { name: "Mark complete · TUE Mar 3", exact: true }).click();
  await expect(row).toContainText("Planned for 2026-03-03");
  await row.getByText("View planned week").click();
  await expect(id("week-progress")).toContainText("1 of 3");
  await expect(id("log-rows")).toContainText("Planned Mar 3");
  await expect(id("log-rows")).toContainText("Effort 9/10");
  await expect(id("adapt-copy")).toContainText("8/10");
  await checkDialog(page, "week-strip");
  await id("week-strip")
    .getByRole("button", { name: /View recording · TUE/ })
    .click();
  await expect(id("load-today")).toHaveText("View ride");
  await checkDialog(page, "history");
  await row.getByText("Schedule again").click();
  await checkDialog(page, "schedule-ride");
  await id("schedule-date").fill("2026-03-03");
  await expect(id("schedule-draft")).toBeDisabled();
  await id("schedule-date").fill("2026-03-11");
  await id("schedule-draft").click();
  await expect(id("week-label")).toHaveText("Draft week");
  await expect(page.getByLabel("wed duration")).toHaveValue("30");
  await id("week-save").click();
  await expect(id("week-total")).toHaveText("1 ride · 30 min");
  await page.reload();
  await expect(id("week-progress")).toContainText("1 of 3");
  await id("week-next").click();
  await expect(id("week-total")).toHaveText("1 ride · 30 min");
  await expect(id("week-log")).toBeHidden();
  await id("progress-week").click();
  await id("progress-bars").getByRole("button", { name: /Mar 2/ }).click();
  await expect(id("log-total")).toContainText("2 rides");
  await id("progress-week").click();
  await id("badges")
    .getByRole("button", { name: /Roll out/ })
    .click();
  await expect(row).toHaveAttribute("open", "");
  await row.getByRole("button", { name: "Undo completion", exact: true }).click();
  await expect(row.getByRole("button", { name: "Mark complete · TUE Mar 3" })).toBeVisible();
  await expect(row.getByLabel("Effort")).toHaveValue("9");
  await row.getByText("View week").click();
  await expect(id("week-progress")).toContainText("0 of 3");
  await expect(id("log-total")).toContainText("2 rides · 35 min · 14.0 km");
});
test("workout log distinguishes a prior slot from activity week and uses the matching ghost", async ({
  page,
}) => {
  const id = (name) => page.locator("#" + name);
  const current = {
    ...recording(false),
    startedAt: "2026-03-03T10:00:00Z",
    plannedSlot: "2026-03-01/endurance/30/classic",
  };
  const earlier = recording(false);
  await openLog(page, [
    current,
    earlier,
    { ...recording(false), startedAt: "2026-02-28T12:00:00Z", controlMode: "resistance" },
    recording(true),
  ]);
  await expect(id("log-total")).toContainText("1 ride · 30 min");
  await id("log-rows")
    .getByText(/Planned Mar 1/)
    .click();
  const row = page.locator('.history-row[data-started-at="' + current.startedAt + '"]');
  await row.getByText("View planned week").click();
  await expect(id("week-title")).toContainText("Feb 23");
  await page.getByLabel("sun workout").selectOption("endurance");
  await page.getByLabel("sun duration").selectOption("30");
  await id("week-save").click();
  await expect(id("week-progress")).toContainText("1 of 4");
  await expect(id("log-rows")).not.toContainText("Mar 3");
  await id("week-strip")
    .getByRole("button", { name: /View recording · SUN/ })
    .click();
  await row.getByText("Analyze").click();
  await id("compare-pb").click();
  await expect(id("compare-ride")).toHaveValue(earlier.startedAt);
  await expect(id("analysis-note")).toContainText("Comparison");
  await id("analysis-log").click();
  await row.getByText("View ride week").click();
  await expect(id("week-title")).toContainText("Mar 2");
  await expect(id("log-rows")).toContainText("Planned Mar 1");
});

test("workout log uses the chosen ride's score without duplicating training or changing effort", async ({
  page,
}) => {
  const id = (name) => page.locator("#" + name);
  const steady = {
    ...recording(true),
    simulator: false,
    startedAt: "2026-03-02T12:00:00Z",
    effortRating: 9,
  };
  const later = { ...recording(false), startedAt: "2026-03-03T11:00:00Z", effortRating: 4 };
  await openLog(page, [later, steady, { ...recording(true), startedAt: "2026-03-03T09:00:00Z" }]);
  await page.getByLabel("tue duration").selectOption("30");
  await id("week-save").click();
  const button = page.getByRole("button", { name: /Mark complete · TUE/ });
  const picker = id("completion-picker");
  const total = "2 rides · 1h 0m · 24.0 km";
  await expect(id("log-total")).toContainText(total);
  await button.click();
  await expect(picker.locator(".ride-card")).toHaveCount(2);
  const choice = picker.getByRole("button", { name: /Effort 9/ });
  await expect(choice).toContainText("100% in pocket");
  await expect(picker.getByRole("button", { name: /Effort 4/ })).toContainText("· 0% in pocket");
  const score = await choice.locator(".ride-score").innerText();
  expect(score).toContain("pts");
  await checkDialog(page, "completion-picker");
  await page.keyboard.press("Escape");
  await expect(button).toBeFocused();
  await expect(id("week-progress")).toContainText("0 of");
  await button.click();
  await choice.click();
  const completed = id("week-strip").locator(".completed .ride-score");
  await expect(completed).toHaveText(score);
  await expect(id("log-total")).toContainText(total);
  await expect(id("adapt-copy")).toContainText("8/10");
  await page.reload();
  await expect(completed).toHaveText(score);
  await expect(id("week-strip").getByRole("button", { name: /Ride again · TUE/ })).toBeVisible();
  const scoreBox = await completed.boundingBox();
  await page.mouse.click(scoreBox.x + scoreBox.width / 2, scoreBox.y + scoreBox.height / 2);
  await expect(page.locator("#week-panel")).toBeHidden();
  const row = page.locator('.history-row[data-started-at="' + steady.startedAt + '"]');
  await expect(row).toHaveAttribute("open", "");
  await expect(row.locator(".history-links .ride-score")).toHaveText(score);
  await row.getByText("Undo completion").click();
  await row.getByText("View week").click();
  await expect(id("week-progress")).toContainText("0 of");
  await expect(id("log-total")).toContainText(total);
  await button.click();
  await expect(choice.locator(".ride-score")).toHaveText(score);
  await picker.getByRole("button", { name: "Cancel completion" }).click();
  await expect(button).toBeFocused();
});

test("progress shows first-ride guidance until the rider has trainer data", async ({ page }) => {
  await page.goto("./#plan");
  await page.locator("#progress-week").click();
  const dialog = page.locator("#progress");
  await expect(dialog).toContainText("Demo rides stay in Past rides");
  await expect(dialog.locator("#progress-bars")).toBeHidden();
  await expect(dialog.locator("#power-records")).toBeHidden();
  await expect(dialog.locator("#badges strong")).toHaveCount(4);
  await checkDialog(page, "progress");
});
