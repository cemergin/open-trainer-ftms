// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { createSession } from "../src/sessions";
import type { RideRecord } from "../src/ride";
import { byId } from "../src/ui/dom";
import { importRideBackup, loadRide, saveFtp, savedFtp, saveCheckpoint } from "../src/services";
import { showTestResult } from "../src/ui/test-result";
import { mountRiderSettings } from "../src/ui/rider-settings";

const plan = createSession("ftp-test");
const source = { source: "trainer", sensorName: null, simulator: false } as const;
const testRide: RideRecord = {
  version: 1,
  startedAt: "2026-05-10T11:12:00Z",
  name: plan.name,
  simulator: false,
  seconds: 4500,
  workoutElapsed: 4500,
  measuredSeconds: 4500,
  workKj: 900,
  averagePower: 200,
  distanceKm: 25,
  completed: true,
  controlMode: "resistance",
  plan,
  sourceChanges: [{ seconds: 0, sources: { power: source, heartRate: source, cadence: source } }],
  samples: Array.from({ length: 4500 }, (_, i) => ({
    seconds: i + 1,
    watts: 200,
    target: 0,
    cadence: 90,
    speed: 20,
    intervalIndex: 10,
    intervalName: "20 min time trial",
  })),
};
beforeEach(() => {
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
});
afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it("lets the rider review an archived result before saving it to their profile", async () => {
  const imported = await importRideBackup(JSON.stringify({ version: 2, rides: [testRide] }));
  expect(imported.imported).toBe(1);
  saveFtp(155);
  mountRiderSettings(byId("base-power", HTMLInputElement), vi.fn());
  byId("rider-settings").scrollIntoView = vi.fn();
  const id = "analysis-ftp-result";
  showTestResult(id, loadRide() ?? undefined);
  expect(byId(id).textContent).toContain("Estimated FTP 190 W");
  byId(id).querySelector("button")?.click();
  expect(byId("rider-ftp", HTMLInputElement).value).toBe("190");
  expect(savedFtp()).toBe(155);
  byId("save-ftp").click();
  expect(savedFtp()).toBe(190);
  showTestResult(id, { ...testRide, testInterrupted: true });
  expect(byId(id).textContent).toContain("paused");
  expect(byId(id).querySelector("button")).toBeNull();
  showTestResult(id, undefined);
  expect(byId(id).hidden).toBe(true);
});
it("rejects a tampered session identifier and interruption marker", async () => {
  for (const altered of [
    { testInterrupted: "false" },
    { ftpAtStart: 601 },
    { ftpAtStart: -1 },
    { plan: { ...plan, sessionId: "typo" } },
  ]) {
    await expect(
      importRideBackup(JSON.stringify({ version: 2, rides: [{ ...testRide, ...altered }] })),
    ).rejects.toThrow(/valid/);
  }
});
vi.mock("../src/ui/arcade", () => ({ mountArcade: () => () => undefined }));
it("restores a paused FTP test warmup and its controls after a reload", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("scrollTo", vi.fn());
  const record = {
    ...testRide,
    simulator: true,
    completed: false,
    seconds: 5,
    workoutElapsed: 5,
    measuredSeconds: 5,
    workKj: 1,
    samples: testRide.samples.slice(0, 5),
  };
  delete record.plan;
  delete record.sourceChanges;
  await saveCheckpoint({
    version: 1,
    savedAt: "2026-05-10T11:12:05Z",
    workout: plan,
    record,
    adjustment: 0,
  });
  await import("../src/main");
  byId("restore-ride").click();
  await vi.advanceTimersByTimeAsync(750);
  expect(byId("ride-state").textContent).toBe("PAUSED");
  expect(byId("action-hint").textContent).toContain("resume when ready");
  expect(byId("ride-mode", HTMLSelectElement).value).toBe("resistance");
  byId("stop").click();
  await vi.advanceTimersByTimeAsync(500);
  expect(byId("ftp-result").textContent).toContain("Demo rides");
  byId("new-ride").click();
  expect(byId("session-title").textContent).toBe("FTP test");
  expect(byId("ride-mode", HTMLSelectElement).disabled).toBe(true);
  byId("clear-custom").click();
  expect(byId("ride-mode", HTMLSelectElement).value).toBe("erg");
  vi.clearAllTimers();
});

it("archives a recovery without connecting, starting, or losing the saved workout", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("scrollTo", vi.fn());
  vi.resetModules();
  const store = await import("../src/services");
  const record = {
    ...testRide,
    completed: false,
    seconds: 5,
    workoutElapsed: 5,
    measuredSeconds: 5,
    workKj: 1,
    samples: testRide.samples.slice(0, 5),
  };
  delete record.plan;
  await store.saveCheckpoint({
    version: 1,
    savedAt: "2026-05-10T11:12:05Z",
    workout: plan,
    record,
    adjustment: 0,
  });
  await import("../src/main");
  const archive = byId("archive-recovery", HTMLButtonElement);
  expect(archive.disabled).toBe(false);
  archive.click();
  await vi.advanceTimersByTimeAsync(500);
  expect(store.loadCheckpoint()).toBeNull();
  expect(store.loadRide()).toMatchObject({ plan, completed: false, seconds: 5 });
  expect(byId("recovery").hidden).toBe(true);
  expect(byId("start", HTMLButtonElement).disabled).toBe(true);
  vi.clearAllTimers();
});

it("does not silently rebase a ride begun without FTP and lets a legacy ride use the current profile", async () => {
  const { showAnalysis } = await import("../src/ui/ride-analysis");
  byId("analysis-panel").scrollIntoView = vi.fn();
  saveFtp(220);
  const older = { ...testRide, samples: [], seconds: 0 };
  showAnalysis({ ...older, ftpAtStart: null }, []);
  expect(byId("analysis-ftp", HTMLInputElement).value).toBe("");
  showAnalysis(older, []);
  expect(byId("analysis-ftp", HTMLInputElement).value).toBe("220");
});
