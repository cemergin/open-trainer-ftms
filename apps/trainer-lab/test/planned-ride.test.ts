// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { loadCheckpoint, saveWeek } from "../src/services";
import { newWeek } from "../src/training-week";
import { byId } from "../src/ui/dom";

vi.mock("../src/ui/arcade", () => ({ mountArcade: () => () => undefined }));
// Run the real trainer path against the in-process FTMS device.
vi.mock(import("../src/services"), async (importOriginal) => {
  const services = await importOriginal();
  return {
    ...services,
    bluetoothSupported: () => true,
    createTrainerConnection: () => services.createTrainerConnection(true),
  };
});

it("rechecks the scheduled workout before starting and keeps its date through pause and resume", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 2, 3, 12));
  vi.stubGlobal("scrollTo", vi.fn());
  try {
    document.documentElement.innerHTML = readFileSync("index.html", "utf8");
    saveWeek(newWeek("aerobic-endurance", ["tue"]));
    await import("../src/main");
    byId("connect-real").click();
    await vi.advanceTimersByTimeAsync(500);
    byId("load-today").click();
    expect(byId("loaded-day").textContent).toContain("TUE Mar 3");
    const start = byId("start", HTMLButtonElement);
    start.click();
    const watts = byId("base-power", HTMLInputElement);
    watts.value = "135";
    watts.dispatchEvent(new Event("input"));
    await vi.advanceTimersByTimeAsync(500);
    expect(byId("ride-state").textContent).toContain("STANDBY");
    expect(loadCheckpoint()).toBeNull();

    start.click();
    await vi.advanceTimersByTimeAsync(2400);
    expect(byId("ride-state").textContent).toContain("RIDING");
    byId("pause").click();
    await vi.advanceTimersByTimeAsync(500);
    expect(byId("ride-state").textContent).toBe("PAUSED");
    const slot = loadCheckpoint()?.record.plannedSlot;
    expect(slot).toMatch(/^2026-03-03\/endurance\//);
    start.click();
    await vi.advanceTimersByTimeAsync(1500);
    expect(byId("ride-state").textContent).toContain("RIDING");
    expect(loadCheckpoint()?.record.plannedSlot).toBe(slot);
  } finally {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  }
});
