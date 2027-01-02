import { expect, test } from "@playwright/test";

// Exercise the Web Bluetooth path through the FTMS parser and the real ride UI.
// No browser chooser or physical trainer is involved.
function mockBike() {
  const data = (...bytes) => new DataView(Uint8Array.from(bytes).buffer);
  const bike = new EventTarget();
  const device = new EventTarget();
  device.name = "Test trainer";
  const control = new EventTarget();
  const notify = (characteristic, value) => {
    characteristic.value = value;
    characteristic.dispatchEvent(new Event("characteristicvaluechanged"));
  };
  control.writeValueWithResponse = async (buffer) => {
    const opcode = new Uint8Array(buffer)[0];
    if (opcode === 5)
      (globalThis.targets ??= []).push(
        new DataView(new Uint8Array(buffer).buffer).getInt16(1, true),
      );
    notify(control, data(0x80, opcode, 1));
  };
  const service = {
    async getCharacteristic(uuid) {
      if (uuid === 0x2acc) return { readValue: () => data(2, 64, 0, 0, 8, 0, 0, 0) };
      if (uuid === 0x2ad8) return { readValue: () => data(0, 0, 88, 2, 1, 0) };
      const remote = uuid === 0x2ad2 ? bike : uuid === 0x2ad9 ? control : new EventTarget();
      remote.startNotifications = remote.stopNotifications = async () => remote;
      return remote;
    },
  };
  device.gatt = {
    connected: true,
    connect: async () => {
      device.gatt.connected = true;
      return device.gatt;
    },
    getPrimaryService: async () => service,
    disconnect: () => {
      device.gatt.connected = false;
    },
  };
  Object.defineProperty(globalThis.navigator, "bluetooth", {
    value: {
      requestDevice: async () => {
        globalThis.chooserCount = (globalThis.chooserCount ?? 0) + 1;
        return device;
      },
    },
  });
  globalThis.dropBike = () => {
    device.gatt.disconnect();
    device.dispatchEvent(new Event("gattserverdisconnected"));
  };
  globalThis.emitBike = (...bytes) => notify(bike, data(...bytes));
}

test("compact setup keeps the trainer safety notice and Start ride in view", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(mockBike);
  await page.goto("./");
  await page.locator("#connect-real").click();
  await expect(page.locator("#bike-safety")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#start")).toBeEnabled();
  await expect(page.locator("#start")).toBeInViewport({ ratio: 1 });
});

async function startFreeRide(page, watts = "105", pulse = false) {
  await page.addInitScript(mockBike);
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:30Z"));
  await page.goto("./");
  await page.locator("#dashboard-view").click();
  await page.getByText("Free ride", { exact: true }).click();
  await page.locator("#base-power").fill(watts);
  if (pulse) {
    await page.locator("#sensor-details summary").click();
    await page.getByLabel("Heart rate source").selectOption("trainer");
  }
  await page.locator("#connect-real").click();
  await page.locator("#start").click();
  await expect(page.locator("#ride-state")).toContainText("RIDING");
}

test("dashboard pulse appears, expires and returns independently of power", async ({ page }) => {
  await startFreeRide(page, "105", true);
  const pulse = page.locator("#heart-rate");
  const send = async (bpm) => {
    await page.evaluate((value) => {
      globalThis.emitBike(0x45, 0, 168, 0, 105, 0);
      if (value !== null) globalThis.emitBike(1, 2, value);
    }, bpm);
    await page.clock.runFor(1000);
  };
  await send(0);
  await expect(pulse).toBeHidden();
  await expect(page.locator("#live-chart-heart-key")).toBeHidden();
  await send(131);
  await expect(pulse).toHaveText("♥ 131 bpm");
  await expect(pulse).toBeVisible();
  await expect(page.locator("#live-chart-heart-value")).toHaveText("131 bpm");
  for (let i = 0; i < 3; i++) await send(null);
  await expect(pulse).toBeHidden();
  await expect(page.locator("#live-chart-heart-value")).toBeEmpty();
  await expect(page.locator("#live-chart-heart-scale")).toBeVisible();
  await expect(page.locator("#live-chart-power-value")).toHaveText("105 W");
  await send(136);
  await expect(pulse).toHaveText("♥ 136 bpm");
  await expect(page.locator("#live-chart-heart-value")).toHaveText("136 bpm");
});

for (const first of ["cadence", "power"]) {
  test(`ERG builds and eases with ${first} arriving 20 ms first`, async ({ page }) => {
    await startFreeRide(page, "180");
    for (let second = 0; second < 14; second++) {
      const parts = { cadence: [5, 0, second < 7 ? 170 : 60, 0], power: [65, 0, 100, 0] };
      for (const name of [first, first === "power" ? "cadence" : "power"]) {
        await page.evaluate((packet) => globalThis.emitBike(...packet), parts[name]);
        await page.clock.runFor(name === first ? 20 : 980);
      }
    }
    expect(await page.evaluate(() => globalThis.targets)).toEqual([100, 120, 140, 160, 180, 50]);
    await expect(page.locator("#cadence")).toHaveText("30");
    await page.locator("#stop").click();
    await expect(page.locator("#ride-recap")).toBeVisible();
  });
}

test("the power marker stays inside the gauge at both extremes, even while ERG settles", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await startFreeRide(page);
  const marker = page.locator(".power-needle");
  await expect(marker).toBeHidden();
  for (const [watts, rpm, edge] of [
    [0, 0, "left"],
    [250, 84, "right"],
    [105, 84, "center"],
  ]) {
    for (let i = 0; i < 2; i++) {
      await page.evaluate(
        ([watts, rpm]) => globalThis.emitBike(0x45, 0, rpm * 2, 0, watts, 0),
        [watts, rpm],
      );
      await page.clock.runFor(1000);
    }
    await expect(page.locator("#power")).toHaveText(String(watts));
    if (watts === 0) await expect(page.locator("#feedback-label")).toHaveText("ERG settling");
    await expect(marker).toBeVisible();
    const bar = await page.locator(".power-gauge").boundingBox();
    const box = await marker.boundingBox();
    const left = box.x - bar.x;
    const right = bar.x + bar.width - box.x - box.width;
    expect(left).toBeGreaterThanOrEqual(0);
    expect(right).toBeGreaterThanOrEqual(0);
    if (edge === "center") expect(Math.abs(left - right)).toBeLessThan(1);
    else expect(edge === "left" ? left : right).toBeLessThanOrEqual(2);
  }
  await page.locator("#pause").click();
  await expect(marker).toBeHidden();
});

test("105 W stays steady through split messages and single zeros, then expires on silence", async ({
  page,
}) => {
  await startFreeRide(page);
  const send = async (flag, value) => {
    await page.evaluate(([flag, value]) => globalThis.emitBike(flag, 0, value, 0), [flag, value]);
    await page.clock.runFor(500);
  };
  for (let i = 0; i < 7; i++) {
    await send(0x41, i === 5 ? 0 : 105);
    await send(0x05, i === 4 ? 0 : 168);
    if (i >= 3) {
      await expect(page.locator("#power")).toHaveText("105");
      await expect(page.locator("#live-chart-power-value")).toHaveText("105 W");
      await expect(page.locator("#auto-pause")).toBeHidden();
    }
  }
  await expect(page.locator("#pocket-range")).toHaveText("97–113 W");
  await expect(page.locator("#feedback-label")).toHaveText("In the pocket");
  await page.clock.runFor(3000);
  await expect(page.locator("#power")).toHaveText("—");
  await expect(page.locator(".power-needle")).toBeHidden();
  await expect(page.locator("#auto-pause")).toBeHidden();
  await expect(page.locator("#ride-state")).toContainText("RIDING");
  await page.clock.runFor(2500);
  await expect(page.locator("#ride-state")).toHaveText("PAUSED");
  await expect(page.locator("#message")).toContainText("No fresh trainer data");
});

test("Speak intervals previews the next effort before the countdown and target switch", async ({
  page,
}) => {
  await page.addInitScript(() => {
    globalThis.spoken = [];
    Object.defineProperty(globalThis, "speechSynthesis", {
      value: {
        speak: (utterance) => globalThis.spoken.push(utterance.text),
        cancel: () => {},
      },
    });
  });
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:30Z"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await page.locator("#dashboard-view").click();
  await page.locator("#duration").selectOption("15");
  await page.locator("#workout-options").getByText("Five efforts", { exact: true }).click();
  await page.locator("#base-power").fill("100");
  await page.locator("#connect-simulator").click();
  await page.locator("#start").click();
  await expect(page.locator("#ride-state")).toContainText("RIDING");
  await page.locator("#spoken-cues").check();
  for (let i = 0; i < 3; i++) {
    await page.locator("#skip-interval").click();
    await page.locator("#skip-interval").click();
    await expect(page.locator("#step-count")).toContainText("INTERVAL " + (i + 2) + " /");
  }
  await expect(page.locator("#up-next-name")).toHaveText("Effort 1 of 5");
  const spoken = () => page.evaluate(() => globalThis.spoken);
  for (let i = 0; i < 13; i++) await page.clock.fastForward(4000);
  await page.clock.runFor(250);
  await expect(page.locator("#up-next-countdown")).toHaveText("In 00:08");
  expect((await spoken()).at(-1)).toBe("Up next. Effort 1 of 5. 125 watts.");
  await page.clock.fastForward(4000);
  for (const count of ["3", "2", "1"]) {
    await page.clock.runFor(1000);
    await expect(page.locator("#step-name")).toHaveText("Warm up");
    await expect(page.locator("#up-next-countdown")).toHaveText("In 00:0" + count);
    expect((await spoken()).at(-1)).toBe(count);
  }
  await page.clock.runFor(1200);
  await expect(page.locator("#step-name")).toHaveText("Effort 1 of 5");
  expect((await spoken()).slice(-4)).toEqual(["Up next. Effort 1 of 5. 125 watts.", "3", "2", "1"]);
  await page.locator("#stop").click();
});

test("a held 100 W never earns full credit for a planned 180 W", async ({ page }) => {
  await startFreeRide(page, "180");
  await page.clock.runFor(50);
  await page.evaluate(() => globalThis.emitBike(5, 0, 0, 0));
  for (let second = 0; second < 15; second++) {
    await page.evaluate(() => globalThis.emitBike(65, 0, 100, 0));
    await page.clock.runFor(1000);
  }
  expect(await page.evaluate(() => globalThis.targets)).toEqual([100]);
  await page.locator("#stop").click();
  await expect(page.locator("#score-coverage")).toHaveText("00:00 scored · 00:15 held or building");
  await expect(page.locator("#ride-recap")).not.toContainText("100%");
});

test("a trainer ride loads with no ERG writes and pins only after finishing, even on a different day", async ({
  page,
}) => {
  await page.addInitScript(mockBike);
  await page.clock.install({ time: new Date("2026-03-03T12:00:00") });
  await page.clock.pauseAt(new Date("2026-03-03T12:00:30"));
  await page.goto("./");
  const click = (id) => page.locator("#" + id).click();
  await click("dashboard-view");
  await click("connect-real");
  await click("open-week");
  await page.getByRole("button", { name: /^Club week/ }).click();
  await click("week-save");
  await page.getByRole("button", { name: /Load ride · WED/ }).click();
  await expect(page.locator("#start")).toBeEnabled();
  expect(await page.evaluate(() => globalThis.targets ?? [])).toEqual([]);
  await click("start");
  await expect(page.locator("#ride-state")).toContainText("RIDING");
  await page.evaluate(() => {
    globalThis.setInterval(() => globalThis.emitBike(0x45, 0, 168, 0, 50, 0), 1000);
  });
  for (let i = 0; i < 3; i++) await page.clock.fastForward(3000);
  await click("skip-interval");
  await expect(page.locator("#step-count")).toContainText("2 / 3");
  await click("skip-interval");
  await expect(page.locator("#step-count")).toContainText("3 / 3");
  for (let i = 0; i < 60; i++) await page.clock.fastForward(5000);
  await expect(page.locator("#summary-label")).toHaveText("SAVED ON THIS DEVICE");
  await click("return-week");
  const progress = page.locator("#week-progress");
  await expect(progress).toHaveText("1 of 4 rides complete");
  await expect(page.locator(".completed")).toContainText("With skips · Mar 3");
  await page.reload();
  await expect(progress).toHaveText("1 of 4 rides complete");
  await page.getByRole("button", { name: /Unpin ride · WED/ }).click();
  await expect(progress).toHaveText("0 of 4 rides complete");
  await page.getByRole("button", { name: /Pin ride · Mar 3 · WED/ }).click();
  await expect(progress).toHaveText("1 of 4 rides complete");
  await click("week-edit");
  await page.getByLabel("wed workout").selectOption("base");
  await click("week-save");
  await expect(progress).toHaveText("0 of 4 rides complete");
});

test("trainer signal reports gaps and a disconnect recovers paused without reopening the chooser or writing ERG", async ({
  page,
}) => {
  await startFreeRide(page);
  const send = async () => page.evaluate(() => globalThis.emitBike(0x45, 0, 164, 0, 105, 0));
  await send();
  await page.clock.runFor(3000);
  await expect(page.locator("#signal-open")).toContainText("delayed");
  await send();
  await page.clock.runFor(500);
  await page.locator("#signal-open").click();
  await expect(page.locator("#link-delays")).toHaveText("1");
  await expect(page.locator("#link-power")).toContainText("0.5 s");
  await page.getByRole("button", { name: "Close signal" }).click();
  const targets = await page.evaluate(() => globalThis.targets);
  const time = await page.locator("#elapsed").innerText();
  await page.evaluate(() => globalThis.dropBike());
  await page.clock.runFor(500);
  await expect(page.locator("#restore-ride")).toHaveText("Reconnect & recover →");
  await page.locator("#restore-ride").click();
  await expect(page.locator("#ride-state")).toHaveText("PAUSED");
  await expect(page.locator("#elapsed")).toHaveText(time);
  expect(await page.evaluate(() => globalThis.chooserCount)).toBe(1);
  expect(await page.evaluate(() => globalThis.targets)).toEqual(targets);
  await send();
  await page.locator("#start").click();
  await expect(page.locator("#ride-state")).toContainText("RIDING");
  expect(await page.evaluate(() => globalThis.targets.at(-1))).toBeLessThanOrEqual(50);
});
