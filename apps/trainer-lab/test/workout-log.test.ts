// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createWorkout } from "../src/workout";
import type { RideRecord } from "../src/ride";
import { newWeek } from "../src/training-week";
import { saveWeek, saveRide, listRides, rateRide } from "../src/services";
import { byId } from "../src/ui/dom";
import { logActions, type LogActions } from "../src/ui/log-actions";
import { openRecording, renderWeekLog, trainingTime } from "../src/ui/workout-log";
import { mountWeek } from "../src/ui/week";
import { renderRideHistory } from "../src/ui/history";
import { rideScore } from "../src/ui/ride-score";
import { showAnalysis } from "../src/ui/ride-analysis";

const monday = "2026-03-02";
const plan = createWorkout("endurance", 20, 100);
const ride: RideRecord = {
  version: 1,
  name: plan.name,
  plan,
  completed: true,
  simulator: false,
  startedAt: new Date(2026, 2, 3, 11).toISOString(),
  seconds: 1200,
  distanceKm: 8,
  averagePower: 100,
  workKj: 120,
  samples: [{ seconds: 1, watts: 100, target: 60, speed: 24, cadence: 80 }],
};
function actions(): LogActions {
  return {
    openWeek: vi.fn(),
    rate: vi.fn(async (r: RideRecord, v: number | undefined) => rateRide(r.startedAt, v)),
    changed: vi.fn(),
    pending: undefined,
  };
}
beforeEach(async () => {
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  Element.prototype.scrollIntoView = vi.fn();
  await saveRide(ride);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});
it("shows the recorded Circuit score and only reports a pocket percentage for scored ERG time", async () => {
  const sprint: RideRecord = {
    ...ride,
    controlMode: "erg",
    seconds: 10,
    distanceKm: 0.1,
    samples: Array.from({ length: 10 }, (_, i) => ({
      seconds: i + 1,
      speed: 36,
      target: 100,
      watts: 100,
      cadence: 80,
      distanceKm: (i + 1) / 100,
    })),
  };
  const score = rideScore(sprint);
  const again = rideScore(sprint);
  const resistance = rideScore({ ...sprint, controlMode: "resistance" });
  const offTarget = rideScore(ride);
  const empty = rideScore({ ...ride, samples: [] });
  const invalid = rideScore({ ...ride, seconds: -1 });
  await vi.waitFor(() => expect(score.textContent).toBe("185 pts · 100% in pocket"));
  expect(again.textContent).toBe(score.textContent);
  expect(resistance.textContent).toMatch(/^\d+ pts$/);
  expect(offTarget.textContent).toContain(" · 0% in pocket");
  expect(empty.textContent).toBe("No score recorded");
  expect(invalid.textContent).toBe("Score unavailable");
});
it("uses a single history row to edit effort and follow a completed date", async () => {
  saveWeek(newWeek("aerobic-endurance", ["tue"]), monday);
  const links = actions();
  const history = byId("ride-history");
  renderRideHistory(history, listRides(), vi.fn(), undefined, undefined, links);
  renderWeekLog(monday, openRecording);
  byId("log-rows").querySelector("button")?.click();
  const row = history.querySelector("details");
  expect(row?.open).toBe(true);
  await vi.waitFor(() => expect(row?.querySelector("select")).toBeTruthy());
  const field = row?.querySelector("select");
  if (!field) throw new Error("Missing effort control");
  field.value = "8";
  field.dispatchEvent(new Event("change"));
  await vi.waitFor(() => expect(listRides()[0]?.effortRating).toBe(8));
  await vi.waitFor(() => expect(field.closest(".history-links")?.ariaBusy).toBe("false"));
  field.focus();
  renderRideHistory(history, listRides(), vi.fn(), undefined, undefined, links);
  expect(document.activeElement).toBe(history.querySelector("select"));
  expect(history.querySelector("select")?.value).toBe("8");
  const complete = Array.from(history.querySelectorAll("button")).find(
    (b) => b.textContent === "Mark complete · TUE Mar 3",
  );
  complete?.click();
  await vi.waitFor(() => expect(links.changed).toHaveBeenCalledOnce());
  renderWeekLog(monday, openRecording);
  expect(byId("log-rows").textContent).toContain("Planned Mar 3 · Workout complete · Effort 8/10");
  const updated = listRides()[0];
  if (!updated) throw new Error("Missing ride");
  const group = logActions(updated, [updated], links);
  group.querySelector("button")?.click();
  expect(links.openWeek).toHaveBeenCalledWith(monday);
  Array.from(group.querySelectorAll("button"))
    .find((b) => b.textContent === "Undo completion")
    ?.click();
  await vi.waitFor(() => expect(listRides()[0]?.plannedSlot).toBeUndefined());
  renderWeekLog("2026-03-09", openRecording);
  expect(byId("week-log").hidden).toBe(true);
  expect(trainingTime(9)).toBe("9 s");
  expect(trainingTime(5400)).toBe("1h 30m");
});
it("rechecks a changing week before marking a workout complete and restores an effort that failed to save", async () => {
  saveWeek(newWeek("aerobic-endurance", ["tue"]), monday);
  const links = actions();
  links.rate = vi.fn().mockResolvedValue(false);
  const group = logActions(ride, [ride], links);
  const field = group.querySelector("select");
  if (!field) throw new Error("Missing effort control");
  field.value = "5";
  field.dispatchEvent(new Event("change"));
  await vi.waitFor(() => expect(group.textContent).toContain("Could not save"));
  expect(field.value).toBe("");
  saveWeek(newWeek("easy", ["tue"]), monday);
  Array.from(group.querySelectorAll("button"))
    .find((b) => b.textContent.startsWith("Mark complete"))
    ?.click();
  expect(group.textContent).toContain("plan changed");
  expect(listRides()[0]?.plannedSlot).toBeUndefined();
});
it("adds only to rest days, leaving saved rides and other drafts intact", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 2, 3, 12));
  const links = actions();
  saveWeek(newWeek("aerobic-endurance", ["tue"]), monday);
  const view = mountWeek(vi.fn(), openRecording);
  links.openWeek = view;
  const group = logActions(ride, [ride], links);
  const dialog = byId("schedule-ride", HTMLDialogElement);
  dialog.showModal = () => {
    dialog.open = true;
  };
  dialog.close = () => {
    dialog.open = false;
  };
  Array.from(group.querySelectorAll("button"))
    .find((b) => b.textContent === "Schedule again")
    ?.click();
  const field = byId("schedule-date", HTMLInputElement);
  const add = byId("schedule-draft", HTMLButtonElement);
  expect(field.value).toBe("2026-03-04");
  for (const key of ["2026-03-02", "2026-03-03", "2026-03-04"]) {
    field.value = key;
    field.dispatchEvent(new Event("input"));
    expect(add.disabled).toBe(key !== "2026-03-04");
  }
  add.click();
  expect(byId("week-total").textContent).toContain("2 rides");
  expect(byId("week-label").textContent).toBe("Draft week");
  view(monday, {
    day: "wed",
    type: "ride",
    preset: "tempo",
    minutes: 40,
    variant: "hot",
    referenceWatts: "auto",
  });
  expect(byId("week-status").textContent).toContain("unchanged");
  expect(byId("week-total").textContent).toContain("40 min");
});
it("offers only prior complete ghost matches and lets a manual selection win", async () => {
  const later = { ...ride, startedAt: new Date(2026, 2, 5).toISOString() };
  const partial = { ...ride, completed: false, startedAt: new Date(2026, 2, 2).toISOString() };
  const all = [ride, later, partial];
  const best = byId("compare-pb", HTMLButtonElement);
  const select = byId("compare-ride", HTMLSelectElement);
  showAnalysis(ride, all);
  expect(best.hidden).toBe(true);
  showAnalysis(later, all);
  expect(best.hidden).toBe(false);
  best.click();
  select.value = partial.startedAt;
  select.dispatchEvent(new Event("change"));
  await Promise.resolve();
  expect(select.value).toBe(partial.startedAt);
  best.click();
  await vi.waitFor(() => expect(select.value).toBe(ride.startedAt));
});
