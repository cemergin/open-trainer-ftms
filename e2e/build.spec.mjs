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
