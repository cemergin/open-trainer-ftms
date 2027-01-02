// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { Progress, bestPower } from "../src/progress";
import type { RideRecord } from "../src/ride";
import { saveRide } from "../src/services";
import { mountProgress } from "../src/ui/progress";
import { byId } from "../src/ui/dom";

const record: RideRecord = {
  name: "Tempo",
  version: 1,
  completed: true,
  startedAt: new Date().toISOString(),
  seconds: 1200,
  simulator: false,
  distanceKm: 7,
  workKj: 120,
  averagePower: 100,
  samples: Array.from({ length: 1200 }, (_, i) => ({
    seconds: i + 1,
    watts: i < 300 ? 160 : 80,
    cadence: 90,
    speed: 30,
    target: 100,
  })),
};
it("computes best continuous watts with irregular sample times and no missing data credit", () => {
  const samples = [0.5, 2, 3, 4, 5, 6].map((seconds, i) => ({
    watts: i < 2 ? 100 : 200,
    seconds,
    speed: null,
    cadence: null,
    target: 200,
  }));
  expect(bestPower({ ...record, samples }, 5)).toBe(180);
  for (const change of [{ watts: null }, { signalBreak: true }, { seconds: 5.75 }]) {
    const broken = samples.map((s, i) => (i === 3 ? { ...s, ...change } : s));
    expect(bestPower({ ...record, samples: broken }, 5)).toBeNull();
  }
  expect(bestPower(record, 1200)).toBe(100);
  expect(bestPower(record, 300)).toBe(160);
});
it("finds a peak that ends between readings without credit across a pause", () => {
  const samples = [1, 3, 5, 7].map((seconds, i) => ({
    seconds,
    watts: [0, 300, 200, 100][i] ?? 0,
    speed: null,
    cadence: null,
    target: 200,
  }));
  expect(bestPower({ ...record, samples }, 5)).toBe(220);
  expect(bestPower({ ...record, samples }, 0)).toBeNull();
});
it("shows real local rides by week, ignoring demos and power source changes", () => {
  const p = new Progress();
  p.add({ ...record, simulator: true });
  expect(p.count).toBe(0);
  const source = { source: "trainer", sensorName: null, simulator: false } as const;
  p.add({
    ...record,
    sourceChanges: ["one", "two"].map((sensorName, seconds) => ({
      seconds,
      sources: { power: { ...source, sensorName }, cadence: source, heartRate: source },
    })),
  });
  expect(p.bests.size).toBe(0);
  p.add(record);
  expect(p.weeks.at(-1)).toMatchObject({ count: 2, seconds: 2400, best: 160 });
  expect(p.bests.get(5)?.watts).toBe(160);
});
it("loads recorded data only on opening Progress and switches the weekly metric", async () => {
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  const dialog = byId("progress", HTMLDialogElement);
  dialog.showModal = () => {
    dialog.open = true;
  };
  await saveRide(record);
  dialog.close = () => {
    dialog.open = false;
  };
  const links = { ride: vi.fn(), week: vi.fn() };
  mountProgress(links);
  byId("progress-week").click();
  await vi.waitFor(() => expect(byId("power-records").textContent).toContain("160 W"));
  const metric = byId("progress-metric", HTMLSelectElement);
  expect(byId("progress-totals").textContent).toContain("20 min");
  metric.value = "power";
  metric.dispatchEvent(new Event("change"));
  expect(byId("progress-bars").textContent).toContain("160 W");
  byId("progress-bars").querySelector("button")?.click();
  expect(links.week).toHaveBeenCalledOnce();
  for (const id of ["power-records", "badges"]) {
    byId(id).querySelector("button")?.click();
    expect(links.ride).toHaveBeenLastCalledWith(record.startedAt);
  }
  expect(links.ride).toHaveBeenCalledTimes(2);
  expect(byId("progress-data").hidden).toBe(false);
  localStorage.clear();
  byId("progress-week").click();
  await vi.waitFor(() => expect(byId("progress-status").textContent).toContain("Demo rides"));
  expect(byId("progress-data").hidden).toBe(true);
  expect(byId("badges").querySelectorAll("button")).toHaveLength(0);
  localStorage.clear();
});
