import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const site = "https://opentrainer.me/";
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
  await page.locator("#workout-options").getByText("City surges", { exact: true }).click();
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

test("Lab simulates workout changes without writing targets and resets on Stop", async ({
  page,
}) => {
  await page.goto("lab.html");
  const panel = page.locator("#scenarios");
  const action = (name) => panel.getByRole("button", { name, exact: true });
  await expect(panel).toBeHidden();
  await page.locator("#connect-simulator").click();
  await expect(action("105 W")).toBeDisabled();
  for (const width of [1001, 1366]) {
    await page.setViewportSize({ width, height: 768 });
    const clipped = await panel
      .locator("button")
      .evaluateAll((nodes) =>
        nodes
          .filter((b) => b.scrollWidth > b.clientWidth || b.scrollHeight > b.clientHeight)
          .map((b) => b.textContent),
      );
    expect(clipped).toEqual([]);
  }
  await page.locator("#test-sequence").click();
  const lastCommand = await page.locator("#latest-command").textContent();
  await action("105 W").click();
  await expect(page.locator("#power")).toHaveText("105");
  await action("+10 W").click();
  await action("+10 W").click();
  await action("−10 W").click();
  await expect(page.locator("#power")).toHaveText("115");
  await action("0 rpm").click();
  await expect(page.locator("#cadence")).toHaveText("0");
  await expect(page.locator("#power")).toHaveText("115");
  await action("Coast").click();
  await expect(page.locator("#power")).toHaveText("0");
  await action("Run 25 s workout").click();
  await expect(page.locator("#power")).toHaveText("80");
  await action("Sprint 180 W").click();
  await expect(page.locator("#power")).toHaveText("180");
  await expect(page.locator("#latest-command")).toHaveText(lastCommand);
  await action("6 s dropout").click();
  await expect(page.locator("#scenario-status")).toContainText("muted");
  await page.locator("#stop").click();
  await expect(action("+10 W")).toBeDisabled();
  await page.locator("#test-sequence").click();
  await expect(page.locator("#scenario-status")).toContainText("Following");
  await expect(page.locator("#power")).toHaveText("80");
  await page.locator("#stop").click();
  await page.locator("#disconnect").click();
  await expect(panel).toBeHidden();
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
  const references = JSON.parse(
    await readFile(new URL("./scene-colors.json", import.meta.url), "utf8"),
  );
  const rendered = new Set();
  for (const name of names) {
    await city.selectOption({ label: name });
    if (name === "Nevşehir")
      await expect(page.locator("#stage")).toHaveAttribute("data-ready", "true");
    await expect(page.locator("#contrast"), name).toHaveText(/changes · [1-9]\d*\.\d%/);
    // Average channel error on a small image tolerates differences in font rasterization.
    const { sample, delta } = await page.locator("#stage").evaluate(async (canvas, reference) => {
      const thumb = canvas.ownerDocument.createElement("canvas");
      thumb.width = 16;
      thumb.height = 9;
      const ctx = thumb.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(canvas, 0, 0, 16, 9);
      const sample = thumb.toDataURL();
      const pixels = ctx.getImageData(0, 0, 16, 9).data;
      const ref = new globalThis.Image();
      ref.src = "data:image/png;base64," + reference;
      await ref.decode();
      ctx.drawImage(ref, 0, 0);
      const baseline = ctx.getImageData(0, 0, 16, 9).data;
      const delta =
        pixels.reduce((sum, value, i) => sum + Math.abs(value - baseline[i]), 0) / (16 * 9 * 3);
      return { sample, delta };
    }, references[name]);
    expect(delta, name).toBeLessThan(10);
    expect(rendered.has(sample), name).toBe(false);
    rendered.add(sample);
  }
});

test("storage exhaustion offers a usable CSV and never claims success", async ({ page }) => {
  await page.addInitScript(() => {
    // Exercise the localStorage fallback on browsers without IndexedDB.
    Object.defineProperty(globalThis, "indexedDB", { value: undefined });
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

test("the rider guide works under the Pages path and every screenshot loads", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  const guide = page.getByRole("link", { name: "Rider guide ↗" });
  await expect(guide).toHaveAttribute("href", "./guide.html");
  await page.goto("guide.html");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your first ride.");
  const images = page.getByRole("img");
  await expect(images).toHaveCount(14);
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded();
    await expect(image).toHaveAttribute("alt", /.+/);
    await expect.poll(() => image.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  }
  expect(await page.locator("body").evaluate((body) => body.scrollWidth <= body.clientWidth)).toBe(
    true,
  );
});

test("compact desktop keyboard navigation reaches the entire rider palette", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 720 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await expect(page.locator("#connection-detail")).toContainText("Hardware validation pending");
  const opener = page.getByRole("button", { name: /Edit rider/ });
  await opener.focus();
  await page.keyboard.press("Enter");
  const editor = page.getByRole("dialog", { name: "Your rider" });
  await expect(editor).toBeVisible();
  await expect(editor.getByRole("radio")).toHaveCount(40);
  expect(await editor.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.getByLabel("Race number").fill("42");
  await page.getByRole("button", { name: "Save rider" }).click();
  await page.reload();
  await expect(opener).toContainText("#42");
  await expect(page.locator("#street")).toHaveAccessibleName(/number 42/);
});

test("sharing uses the public card and a fixed invite with a clipboard fallback", async ({
  page,
}) => {
  const card = site + "share/preview.png";
  await page.goto("./?v=private");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", site);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", card);
  await expect(page.getByRole("link", { name: "Share Open Trainer ↗" })).toHaveAttribute(
    "href",
    "./guide.html#share",
  );
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        async writeText(value) {
          if (globalThis.copied) throw new Error("Denied");
          globalThis.copied = value;
        },
      },
    });
  });
  await page.goto("guide.html?private=true#share");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", site + "guide.html");
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute("content", card);
  const invite = page.getByRole("textbox", { name: "Invitation" });
  const copy = page.getByRole("button", { name: "Copy invite" });
  await copy.click();
  await expect(page.getByRole("status")).toHaveText("Invite copied.");
  const content = await page.evaluate(() => globalThis.copied);
  expect(content).toBe(await invite.inputValue());
  expect(content).toContain(site + "?city=Tokyo");
  expect(content).not.toContain("private");
  await copy.click();
  await expect(invite).toBeFocused();
  expect(await invite.evaluate((el) => el.selectionEnd - el.selectionStart)).toBe(content.length);
  const image = await page
    .getByRole("link", { name: "Download wide card" })
    .evaluate(async (link) => {
      const img = new globalThis.Image();
      img.src = link.href;
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    });
  expect(image).toEqual([1200, 630]);
  const response = await page.request.get("guide/rider-guide.pdf");
  expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("the main Share button opens a public link fallback and leaves the workout running", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await page.goto("./?city=London&private=test");
  const share = page.getByRole("button", { name: "Share Open Trainer" });
  await page.locator("#lab-link").focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Toggle fullscreen" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(share).toBeFocused();
  await page.locator("#connect-simulator").click();
  await page.locator("#start").click();
  await expect(page.locator("#ride-state")).toHaveText("● RIDING");
  await share.click();
  const modal = page.getByRole("dialog", { name: "Share Open Trainer" });
  await expect(modal).toBeVisible();
  await expect.poll(() => modal.locator("img").evaluate((img) => img.naturalWidth)).toBe(1200);
  const link = modal.getByLabel("Public link");
  await expect(link).toHaveValue(site);
  await modal.getByRole("button", { name: "Copy link" }).click();
  await expect(link).toBeFocused();
  await expect(modal.getByRole("status")).toContainText("Copy command");
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
  await expect(page.locator("#ride-state")).toHaveText("● RIDING");
  await share.click();
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
  await expect(page.locator("#ride-state")).toHaveText("● RIDING");
});

test("Lab guided capability checks end idle and expose the command results", async ({ page }) => {
  await page.goto("lab.html#checks");
  await page.locator("#connect-simulator").click();
  await page.locator("#checks-run").click();
  await expect(page.locator("#checks-progress")).toContainText(
    "Sequence complete. Stop accepted.",
    { timeout: 12000 },
  );
  await expect(page.locator("#checks-results")).toContainText("Accepted");
  await expect(page.locator("#activity-state")).toHaveText("idle");
  await expect(page.locator("#checks-copy")).toBeEnabled();
});

test("the immersive dashboard lines up below the road without a heart rate source", async ({
  page,
}) => {
  await page.goto("./");
  await page.locator("#connect-simulator").click();
  await page.locator("#start").click();
  await expect(page.locator("#focus-pause")).toBeVisible();
  await expect(page.locator("#live-chart-power-value")).toHaveText(/^\d+ W$/);
  for (const id of [
    "focus-pulse",
    "heart-rate",
    "live-chart-heart-key",
    "live-chart-heart-scale",
    "live-chart-heart-zero",
  ])
    await expect(page.locator("#" + id)).toBeHidden();
  await expect(page.locator("#live-chart")).not.toHaveAttribute("aria-label", /heart rate/i);
  for (const width of [1728, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    const bounds = (selector) => page.locator(selector).boundingBox();
    const road = await bounds("#circuit");
    const power = await bounds(".main-metrics");
    const gauge = await bounds("#ride-feedback");
    const times = await bounds(".secondary-metrics");
    const actions = await bounds(".ride-actions");
    expect(road.width).toBe(width);
    expect(power.y).toBeGreaterThanOrEqual(road.y + road.height);
    expect(power.width).toBeCloseTo(gauge.width, 0);
    expect(gauge.x).toBeGreaterThan(power.x + power.width);
    expect(Math.abs(gauge.y - power.y)).toBeLessThan(36);
    expect(times.x).toBeCloseTo(power.x, 0);
    expect(actions.x).toBeCloseTo(gauge.x, 0);
    expect((await bounds(".coaching-strip")).x).toBeCloseTo(power.x, 0);
  }
  await page.locator("#stop").click();
});

test("wide track preserves controls and requires confirmation to cross 120%", async ({ page }) => {
  await page.goto("./");
  await page.locator("#connect-simulator").click();
  await page.locator("#start").click();
  await expect(page.locator("#focus-pause")).toBeVisible();
  await page.keyboard.press("d");
  await page.locator("#wide-track").click();
  await expect(page.locator("#street")).toBeInViewport();
  await expect(page.locator("#pause")).toBeInViewport();
  await expect(page.locator("#power-up")).toBeInViewport();
  await expect(page.locator("#live-speed")).toBeHidden();
  for (let i = 0; i < 5; i++) await page.locator("#power-up").click();
  await expect(page.locator("#target")).toHaveText("120");
  await expect(page.locator("#effort-confirm")).toContainText("confirm");
  await page.locator("#power-up").click();
  await expect(page.locator("#target")).toHaveText("125");
  await page.locator("#stop").click();
});

test("immersive ride shows paired pulse, tracks the interval and keeps controls accessible", async ({
  page,
}) => {
  await page.goto("./");
  await page.locator("#connect-simulator").click();
  await page.locator("#pair-pulse").click();
  await expect(page.locator("#pair-pulse")).toContainText("Monitor selected");
  await page.locator("#start").click();
  await expect(page.locator("#focus-heart")).toBeVisible();
  await expect(page.locator("#focus-heart")).toHaveText(/^\d+$/);
  await expect(page.locator("#live-chart-heart-value")).toHaveText(/^\d+ bpm$/);
  await expect(page.locator("#live-chart-heart-scale")).toBeVisible();
  await expect(page.locator("#focus-power")).toHaveText(/^\d+$/);
  await expect(page.locator("#focus-cadence")).toHaveText(/^\d+$/);
  await expect(page.locator("#focus-lap")).toContainText("LAP 1");
  await expect(page.locator("#focus-profile .current")).toBeInViewport();
  await expect(page.locator("#street")).toBeInViewport({ ratio: 0.98 });
  await page.keyboard.press("p");
  await expect(page.locator("#focus-pause")).toHaveText("Resume");
  await expect(page.locator("body")).toHaveAttribute("data-pocket", "waiting");
  await page.keyboard.press("+");
  await expect(page.locator("#target")).toHaveText("105");
  await page.locator("#menu-toggle").hover();
  await expect(page.locator("#ride-options")).toBeVisible();
  await page.locator("#focus-extend").click();
  await expect(page.locator("#focus-notice")).toContainText("Ride extended to 35:00");
  await expect(page.locator("#total-time")).toContainText("35:00");
  await page.locator("#details-view").click();
  await expect(page.locator("#ride-options")).toBeHidden();
  await page.locator("#focus-view").click();
  await page.locator("#focus-pause").click();
  await expect(page.locator("#focus-pause")).toHaveText("Pause");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#menu-toggle").click();
  await page.locator("#focus-stop").click();
  await expect(page.locator("#summary")).toBeVisible();
});

test("ride finder previews a goal without starting a ride or leaking a cancelled duration", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 720 });
  await page.goto("./");
  await page.locator("#connect-simulator").click();
  const opener = page.locator("#find-ride");
  await opener.click();
  const finder = page.getByRole("dialog", { name: "Find a ride" });
  await expect(finder.getByRole("heading")).toBeInViewport();
  await expect(finder.getByRole("button", { name: "Close ride finder" })).toBeInViewport();
  await finder.getByLabel("Preset duration").selectOption("15");
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await expect(page.locator("#duration")).toHaveValue("30");
  await opener.click();
  await finder.getByRole("button", { name: "Practice bursts" }).click();
  await finder.getByRole("searchbox").fill("nonexistent");
  await expect(page.locator("#finder-status")).toContainText("No matches");
  await finder.getByRole("searchbox").fill("sprints");
  await finder.getByLabel("Preset duration").selectOption("20");
  const count = await finder
    .getByRole("button", { name: /City surges/ })
    .locator(".profile-block")
    .count();
  await finder.getByText("City surges", { exact: true }).click();
  await expect(page.locator("#duration")).toHaveValue("20");
  await expect(page.locator("#workout-profile .profile-block")).toHaveCount(count);
  await expect(page.locator("#step-name")).toHaveText("City surges");
  await expect(page.locator("#start")).toBeEnabled();
  await expect(page.locator("#ride-state")).toHaveText("STANDBY");
});

test("training week saves locally, validates imports and previews without taking trainer control", async ({
  page,
}) => {
  await page.goto("./");
  const panel = page.locator("#week-panel");
  const open = () => panel.locator("summary").click();
  await open();
  await panel.getByLabel("tue workout").selectOption("city");
  await panel.getByLabel("tue duration").selectOption("40");
  await panel.getByLabel("tue spice").selectOption("hot");
  await page.locator("#week-save").click();
  const download = page.waitForEvent("download");
  await page.locator("#week-export").click();
  const exported = await readFile(await (await download).path(), "utf8");
  expect(JSON.parse(exported).days[1]).toMatchObject({
    preset: "city",
    minutes: 40,
    variant: "hot",
  });
  await page.reload();
  await open();
  await panel.locator("#week-edit").click();
  await expect(panel.getByLabel("tue workout")).toHaveValue("city");
  const upload = page.locator("#week-file");
  await upload.setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(page.locator("#week-status")).toContainText("Could not import");
  await expect(panel.getByLabel("tue workout")).toHaveValue("city");
  await panel.locator("#week-cancel").click();
  await panel.getByRole("button", { name: /TUE.*City surges/ }).click();
  await panel.locator("#week-setup").click();
  await expect(page.locator("#step-name")).toContainText("City surges · Hot");
  await expect(page.locator("#duration")).toHaveValue("40");
  await expect(page.locator("#base-power")).toHaveValue("");
  await expect(page.locator("#ride-state")).toHaveText("STANDBY");
  await upload.setInputFiles("apps/trainer-lab/public/endurance-week.example.json");
  await expect(page.locator("#week-status")).toContainText("Imported as a draft");
  await expect(panel.getByLabel("tue workout")).toHaveValue("endurance");
  await page.reload();
  await open();
  await panel.locator("#week-edit").click();
  await expect(panel.getByLabel("tue workout")).toHaveValue("city");
});

test("the inline picker filters and previews the same workout without starting the trainer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "bluetooth", { value: undefined }),
  );
  await page.goto("./");
  await expect(page.locator("#browser-help")).toBeVisible();
  await expect(page.locator("#start")).toBeInViewport({ ratio: 1 });
  await page.locator("#connect-simulator").click();
  await expect(page.locator("#browser-help")).toBeHidden();
  const panel = page.locator(".setup-panel");
  const cards = panel.locator("#workout-options label:visible");
  await expect(cards).toHaveCount(8);
  await expect(panel.getByRole("searchbox")).toHaveCount(0);
  await expect(page.locator("#start")).toBeInViewport({ ratio: 1 });
  await panel.getByRole("button", { name: "Bursts" }).click();
  await expect(cards).toHaveCount(2);
  await expect(page.locator("#step-name")).toHaveText("Steady ride");
  await panel.getByText("City surges", { exact: true }).click();
  await panel.locator("#duration").selectOption("20");
  await panel.locator("label:has(#spice-hot)").click();
  const selected = panel.locator(".workout-option:has(:checked)");
  await expect(selected.locator("small")).toHaveText("20:00");
  await expect(selected.locator(".profile-block")).toHaveCount(
    await page.locator("#workout-profile .profile-block").count(),
  );
  await expect(page.locator("#step-name")).toContainText("City surges · Hot");
  await expect(page.locator("#ride-state")).toHaveText("STANDBY");
  await panel.getByRole("button", { name: "All", exact: true }).click();
  await panel.getByText("Steady ride", { exact: true }).click();
  await page.keyboard.press("ArrowRight");
  await expect(selected.locator("strong")).toHaveText("Five efforts");
  await expect(selected.locator("input")).toBeFocused();
  await expect(page.locator("#ride-finder")).toBeHidden();
});
