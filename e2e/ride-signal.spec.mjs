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
    connect: async () => device.gatt,
    getPrimaryService: async () => service,
    disconnect: () => {
      device.gatt.connected = false;
    },
  };
  Object.defineProperty(globalThis.navigator, "bluetooth", {
    value: { requestDevice: async () => device },
  });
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

async function startFreeRide(page) {
  await page.addInitScript(mockBike);
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:30Z"));
  await page.goto("./");
  await page.locator("#dashboard-view").click();
  await page.getByText("Free ride", { exact: true }).click();
  await page.locator("#base-power").fill("105");
  await page.locator("#connect-real").click();
  await page.locator("#start").click();
  await expect(page.locator("#ride-state")).toContainText("RIDING");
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
