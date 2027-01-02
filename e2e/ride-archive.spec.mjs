import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const samples = Array.from({ length: 260 }, (_, i) => ({
  seconds: i + 1,
  watts: 105,
  target: 105,
  plannedTarget: 105,
  speed: 27,
  cadence: 82,
  distanceKm: (i + 1) / 100,
}));
const record = {
  version: 1,
  startedAt: "2027-01-01T02:00:00Z",
  name: "Steady ride",
  simulator: true,
  completed: false,
  seconds: 260,
  distanceKm: 2.6,
  averagePower: 105,
  workKj: 27.3,
  samples,
};
const checkpoint = {
  version: 1,
  record,
  savedAt: "2027-01-01T02:04:20Z",
  adjustment: 0,
  workout: {
    name: record.name,
    seconds: 1800,
    steps: [{ name: "Ride", seconds: 1800, watts: 105, effort: "steady" }],
  },
};

async function download(page, selector) {
  const downloading = page.waitForEvent("download");
  await page.locator(selector).click();
  return readFile(await (await downloading).path(), "utf8");
}

async function seed(page) {
  const data = JSON.stringify({ version: 2, rides: [record], checkpoint });
  await page.addInitScript((value) => {
    if (!globalThis.localStorage.getItem("open-trainer:rides:v2"))
      globalThis.localStorage.setItem("open-trainer:rides:v2", value);
  }, data);
  await page.goto("./");
  await expect(page.locator("#restore-ride")).toBeVisible();
}

test("migrates a legacy checkpoint once and rejects a stale tab's attempt to finish", async ({
  page,
  context,
}) => {
  await seed(page);
  const stale = await context.newPage();
  await stale.goto("./");
  await expect(stale.locator("#restore-ride")).toBeVisible();
  await page.locator("#archive-recovery").click();
  await expect(page.locator("#recovery")).toBeHidden();
  await stale.locator("#archive-recovery").click();
  await expect(stale.locator("#message")).toContainText("Could not update");
  await stale.close();
  await page.reload();
  await expect(page.locator("#recovery")).toBeHidden();
  const csv = await download(page, "#download");
  expect(csv.split("\n")).toHaveLength(261);
  await page.locator("#review-result").click();
  await expect(page.locator("#analysis-note")).toContainText("260 samples");
  await page.locator("#history-title").click();
  const backup = JSON.parse(await download(page, "#export-data"));
  expect(backup.checkpoint).toBeNull();
  expect(backup.rides).toEqual([{ ...record, plan: checkpoint.workout }]);
  await page.locator(".history-row summary").click();
  await page.getByRole("button", { name: "Ride again" }).click();
  await expect(page.locator("#custom-workout")).toContainText("Steady ride");
  await expect(page.locator("#ride-state")).toHaveText("STANDBY");
});

test("imports a month of rides, checkpoints without touching old traces and exports the full archive", async ({
  page,
}) => {
  await page.goto("./");
  await page.locator("#history-title").click();
  const trace = Array.from({ length: 1800 }, (_, i) => ({
    ...samples[0],
    seconds: i + 1,
    distanceKm: i / 100,
  }));
  const rides = Array.from({ length: 30 }, (_, i) => ({
    ...record,
    seconds: 1800,
    distanceKm: 18,
    completed: true,
    startedAt: new Date(Date.UTC(2025, 0, i + 1)).toISOString(),
    samples: trace,
  }));
  const buffer = Buffer.from(JSON.stringify({ version: 2, rides }));
  expect(buffer.length).toBeGreaterThan(5_300_000);
  await page
    .locator("#import-backup")
    .setInputFiles({ name: "month.json", mimeType: "application/json", buffer });
  await expect(page.locator("#history-count")).toHaveText("30");
  await page.reload();
  await expect(page.locator("#history-count")).toHaveText("30");
  await page.evaluate(() => {
    globalThis.samplesWritten = [];
    const put = globalThis.IDBObjectStore.prototype.put;
    globalThis.IDBObjectStore.prototype.put = function (value, key) {
      if (this.name === "samples") globalThis.samplesWritten.push([key[0], value.length]);
      return put.call(this, value, key);
    };
  });
  await page.locator("#connect-simulator").click();
  await page.locator("#start").click();
  await expect(page.locator("#elapsed")).toHaveText(/^00:0[1-9]/);
  await page.locator("#stop").click();
  await expect(page.locator("#summary-label")).toHaveText("SAVED ON THIS DEVICE");
  const chunks = await page.evaluate(() => globalThis.samplesWritten);
  expect(new Set(chunks.map(([id]) => id)).size).toBe(1);
  expect(chunks.every(([, size]) => size <= 128)).toBe(true);
  await page.reload();
  await page.locator("#history-title").click();
  const backup = JSON.parse(await download(page, "#export-data"));
  expect(backup.rides).toHaveLength(31);
  expect(backup.rides.at(-1)).toEqual(rides[0]);
  expect(backup.rides[0].samples.length).toBeGreaterThan(0);
});

test("a quota error at the last write leaves the entire previous checkpoint intact", async ({
  page,
}) => {
  await seed(page);
  await page.evaluate(() => {
    const put = globalThis.IDBObjectStore.prototype.put;
    globalThis.IDBObjectStore.prototype.put = function (...args) {
      if (this.name === "metadata")
        throw new globalThis.DOMException("Quota exceeded", "QuotaExceededError");
      return put.apply(this, args);
    };
  });
  await page.locator("#archive-recovery").click();
  await expect(page.locator("#message")).toContainText("Could not update");
  await page.reload();
  await expect(page.locator("#restore-ride")).toBeVisible();
  await page.locator("#history-title").click();
  const backup = JSON.parse(await download(page, "#export-data"));
  expect(backup.checkpoint).toEqual(checkpoint);
});

test("blocked IndexedDB leaves controls and CSV export available without claiming a save", async ({
  page,
}) => {
  await page.addInitScript(() => {
    globalThis.IDBFactory.prototype.open = () => {
      throw new globalThis.DOMException("Blocked", "SecurityError");
    };
  });
  await page.goto("./");
  await expect(page.locator("#storage-detail")).toContainText("unavailable");
  await page.locator("#connect-simulator").click();
  await page.locator("#start").click();
  await expect(page.locator("#elapsed")).toHaveText(/^00:0[1-9]/);
  await page.locator("#stop").click();
  await expect(page.locator("#summary-label")).toContainText("SAVE FAILED");
  expect(await download(page, "#download")).toContain(",simulator,");
});
