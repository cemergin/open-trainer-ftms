// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { Circuit } from "../src/arcade";
import { Ride } from "../src/ride";
import { createTrainerConnection, displaySettings, saveRide } from "../src/services";
import { createWorkout } from "../src/workout";
import { mountDashboard } from "../src/ui/dashboard";
import { mountPacer } from "../src/ui/pacer";
import { linkLabel, mountTrainerLink } from "../src/ui/trainer-link";
import { byId } from "../src/ui/dom";
beforeEach(() => {
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});
it("keeps dashboard controls in sync, including chart visibility and storage failure", () => {
  mountDashboard();
  const quick = byId("quick-layout", HTMLSelectElement);
  const layout = byId("display-layout", HTMLSelectElement);
  const chart = byId("display-chart", HTMLInputElement);
  quick.value = "digits";
  quick.dispatchEvent(new Event("change"));
  byId("display-profile").click();
  expect(layout.value).toBe("digits");
  expect(document.body.classList.contains("without-profile")).toBe(true);
  expect(displaySettings()).toEqual({ layout: "digits", chart: true, profile: false });
  chart.click();
  layout.value = "charts";
  layout.dispatchEvent(new Event("change"));
  expect(chart.checked).toBe(true);
  expect(quick.value).toBe("charts");
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("full");
  });
  chart.click();
  expect(quick.value).toBe("balanced");
  expect(byId("layout-note").textContent).toContain("tab only");
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  expect(displaySettings()).toEqual({ layout: "balanced", chart: true, profile: true });
});
it("shows fresh packet and command status without taking trainer control", async () => {
  expect([null, 1000, 3000, 6000].map(linkLabel)).toEqual([
    "Waiting for data",
    "Live",
    "Data delayed",
    "No recent data",
  ]);
  const trainer = createTrainerConnection(true);
  const ride = new Ride(trainer, true);
  const refresh = mountTrainerLink();
  const dialog = byId("signal-dialog", HTMLDialogElement);
  dialog.showModal = () => {
    dialog.open = true;
  };
  dialog.close = () => {
    dialog.open = false;
  };
  refresh(undefined);
  expect(byId("signal-open").hidden).toBe(true);
  await trainer.connect();
  refresh(ride);
  byId("signal-open").click();
  expect(byId("link-source").textContent).toContain("Demo");
  expect(byId("link-command").textContent).toBe("No commands");
  await trainer.acquireControl();
  refresh(ride);
  expect(byId("link-command").textContent).toContain("0x00");
  byId("link-stop").click();
  expect(dialog.open).toBe(false);
  refresh(undefined);
  ride.dispose();
  await trainer.disconnect();
});
it("hides the live ghost and withholds badges after a skip", async () => {
  const ride = new Ride(createTrainerConnection(true), true);
  ride.workout = createWorkout("endurance", 15, 100);
  const sample = { seconds: 1, watts: 100, cadence: 90, speed: 24, target: 100 };
  const saved = await saveRide({
    ...ride.record(),
    startedAt: "2026-01-04T12:00:00Z",
    plan: ride.workout,
    completed: true,
    seconds: 900,
    workoutElapsed: 900,
    samples: [sample],
  });
  expect(saved).toBe(true);
  const race = new Circuit().update([sample], 0);
  const pacer = mountPacer();
  const gap = byId("pb-gap");
  ride.status = "riding";
  ride.elapsed = 1;
  ride.workoutElapsed = 1.001;
  expect(pacer(ride, race)).toBeNull();
  await vi.waitFor(() => expect(pacer(ride, race)).toBe(race.meters));
  expect(gap.hidden).toBe(false);
  expect(gap.textContent).toBe("PB · 0 m ahead");
  ride.workoutElapsed = 1.002;
  expect(pacer(ride, race)).toBeNull();
  expect(gap.hidden).toBe(true);
  ride.status = "finished";
  ride.elapsed = 899.998;
  ride.workoutElapsed = 900;
  expect(pacer(ride, race)).toBeNull();
  expect(byId("race-medals").textContent).toBe("");
  ride.dispose();
});
it("awards demo badges within 1 ms of completion and clears them on reset", () => {
  const ride = new Ride(createTrainerConnection(true), true);
  ride.workout = createWorkout("endurance", 15, 100);
  ride.status = "finished";
  ride.elapsed = 899.999;
  ride.workoutElapsed = 900;
  const race = new Circuit().update([], 0.01);
  const pacer = mountPacer();
  expect(pacer(ride, race)).toBeNull();
  expect(byId("race-medals").textContent).toBe("Demo badges · Roll out");
  expect(pacer(undefined, race)).toBeNull();
  expect(byId("race-medals").textContent).toBe("");
  ride.dispose();
});
