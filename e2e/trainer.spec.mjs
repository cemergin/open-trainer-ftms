import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  page.on("response", (response) => {
    expect.soft(response.status(), response.url()).toBeLessThan(400);
  });
});

async function downloadCsv(page) {
  const downloaded = page.waitForEvent("download");
  await page.locator("#download").click();
  return readFile(await (await downloaded).path(), "utf8");
}

test("recover a paused workout after reload, then export one ride", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Try a demo" }).click();
  await page.locator("#duration").selectOption("20");
  await page.getByText("City sprints", { exact: true }).click();
  await page.locator("label:has(#spice-hot)").click();
  await page.locator("#spice-shuffle").click();
  await page.locator("#start").click();
  await expect(page.locator("#elapsed")).toHaveText(/^00:(?!00)\d{2}$/);
  await page.keyboard.press("Escape");
  await expect(page.locator("#ride-state")).toHaveText("PAUSED");
  await page.locator("#power-up").click();
  await expect(page.locator("#target")).toHaveText("105");
  const elapsed = await page.locator("#elapsed").innerText();
  await page.reload();
  await expect(page.locator("#recovery-detail")).toContainText("Hot mix 2");
  await page.locator("#restore-ride").click();
  await expect(page.locator("#ride-state")).toHaveText("PAUSED");
  await expect(page.locator("#elapsed")).toHaveText(elapsed);
  await expect(page.locator("#target")).toHaveText("105");
  await expect(page.locator("#total-time")).toContainText("20:00");
  await page.locator("#start").click();
  await expect(page.locator("#elapsed")).not.toHaveText(elapsed);
  await page.locator("#stop").click();
  await expect(page.locator("#summary-label")).toHaveText("SAVED ON THIS DEVICE");
  const csv = await downloadCsv(page);
  expect(csv).toContain("elapsed_seconds,power_watts,cadence_rpm");
  expect(csv).toContain(",simulator,");
  await page.reload();
  await expect(page.locator("#recovery")).toBeHidden();
  await page.locator("#history-title").click();
  await expect(page.locator("#history-count")).toHaveText("1");
  await expect(page.locator("#ride-history")).toContainText("Hot mix 2");
});

test("Free ride works across Arcade and Dashboard with a full power trace", async ({ page }) => {
  await page.goto("./?city=Nev%C5%9Fehir");
  await expect(page.locator("#street")).toHaveAttribute("data-ready", "true");
  await page.getByText("Free ride", { exact: true }).click();
  await page.locator("#connect-simulator").click();
  await page.locator("#start").click();
  await expect(page.locator("#remaining-label")).toHaveText("DISTANCE");
  await expect(page.locator("#skip-interval")).toBeHidden();
  await expect(page.locator("#race-score")).toHaveText(/[1-9]\d* PTS/);
  await page.getByRole("button", { name: "Dashboard" }).click();
  await expect(page.locator("#workout-profile")).toBeHidden();
  await expect(page.locator("#live-chart-power")).toHaveAttribute("d", /^M.+L/);
  await page.locator("#stop").click();
  await expect(page.locator("#summary-detail")).toContainText("Open-ended");
});

test("Lab handles a rejected power write before starting, retries and stops", async ({ page }) => {
  await page.goto("lab.html");
  await page.locator("#fault-mode").selectOption("reject-power");
  await page.locator("#connect-simulator").click();
  const sequence = page.locator("#test-sequence");
  await sequence.click();
  await expect(page.locator("#message")).toBeVisible();
  await expect(page.locator("#activity-state")).toHaveText("idle");
  await sequence.click();
  await expect(page.locator("#activity-state")).toHaveText("running");
  await expect(page.locator("#control-state")).toHaveText("owned");
  await expect(page.locator("#power")).toHaveText(/^[0-9]+$/);
  await page.locator("#stop").click();
  await expect(page.locator("#activity-state")).toHaveText("idle");
  await page.locator("#disconnect").click();
  await expect(page.locator("#connection-state")).toHaveText("disconnected");
  await expect(page.locator("#target-power")).toBeDisabled();
});

test("visual review draws each cheering section including the cinematic assets", async ({
  page,
}) => {
  await page.goto("visual-review.html");
  await page.locator("#moment").selectOption({ label: "Cheering section" });
  const city = page.locator("#location");
  const names = await city.locator("option").allTextContents();
  expect(names).toHaveLength(20);
  const rendered = new Set();
  for (const name of names) {
    await city.selectOption({ label: name });
    if (name === "Nevşehir")
      await expect(page.locator("#stage")).toHaveAttribute("data-ready", "true");
    await expect(page.locator("#contrast"), name).toHaveText(/changes · [1-9]\d*\.\d%/);
    // Sample a thumbnail to catch a frozen canvas or two cities drawing the same fallback.
    const sample = await page.locator("#stage").evaluate((canvas) => {
      const thumbnail = canvas.ownerDocument.createElement("canvas");
      thumbnail.width = 32;
      thumbnail.height = 16;
      thumbnail.getContext("2d").drawImage(canvas, 0, 0, 32, 16);
      return thumbnail.toDataURL();
    });
    expect(rendered.has(sample), name).toBe(false);
    rendered.add(sample);
  }
});

test("storage exhaustion offers a usable CSV and never claims success", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Storage full", "QuotaExceededError");
    };
  });
  await page.goto("./");
  await page.locator("#connect-simulator").click();
  await page.locator("#start").click();
  await expect(page.locator("#message")).toContainText("Ride not saved");
  await expect(page.locator("#elapsed")).toHaveText(/^00:(?!00)\d{2}$/);
  await page.locator("#stop").click();
  await expect(page.locator("#summary-label")).toContainText("SAVE FAILED");
  await expect(page.locator("#history-count")).toHaveText("0");
  expect(await downloadCsv(page)).toContain(",simulator,");
});

for (const [mode, label] of [
  ["terrain", "ROAD GRADE"],
  ["resistance", "RESISTANCE"],
]) {
  test(`${mode} controls change only their own target and never show ERG cues`, async ({
    page,
  }) => {
    await page.goto("./");
    await page.locator("#connect-simulator").click();
    await page.locator("#ride-mode").selectOption(mode);
    await page.locator("#start").click();
    await expect(page.locator("#control-label")).toHaveText(label);
    await expect(page.locator("#target-detail")).toBeHidden();
    await expect(page.locator("#live-chart-target-key")).toBeHidden();
    await page.locator("#pause").click();
    await expect(page.locator("#ride-state")).toHaveText("PAUSED");
    const target = Number(await page.locator("#target").innerText());
    await page.locator("#power-up").click();
    await expect(page.locator("#target")).toHaveText(
      String(target + (mode === "terrain" ? 0.5 : 1)),
    );
    await page.locator("#stop").click();
    await expect(page.locator("#summary")).toBeVisible();
  });
}
