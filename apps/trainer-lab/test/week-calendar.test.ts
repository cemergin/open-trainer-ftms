// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import {
  localDate,
  matchesPlan,
  recordingsFor,
  repeatableDay,
  availableSlots,
  plannedWeek,
  recordedWeek,
  shiftDate,
  slotKey,
  thisMonday,
} from "../src/week-calendar";
import { createSession } from "../src/sessions";
import { createWorkout } from "../src/workout";
import { spiceWorkout } from "../src/workout-spice";
import { newWeek, sessionDay, type PlannedRide } from "../src/training-week";
import { loadWeek, saveWeek, repeatWeek } from "../src/services";
import type { RideRecord } from "../src/ride";

afterEach(() => {
  localStorage.clear();
  vi.useRealTimers();
});
const monday = "2026-03-02";
const friday = sessionDay("fri", "social");
const slot = slotKey(monday, friday);
const ride: RideRecord = {
  version: 1,
  simulator: false,
  completed: true,
  seconds: 1800,
  startedAt: new Date(2026, 2, 4, 22).toISOString(),
  name: "Social ride",
  distanceKm: 10,
  averagePower: 85,
  workKj: 153,
  samples: [],
  plan: createSession("social", 145),
};
it("uses local dates at year boundaries and across daylight saving", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2027, 0, 1, 0, 1));
  expect(localDate()).toBe("2027-01-01");
  expect(thisMonday()).toBe("2026-12-28");
  expect(shiftDate(monday, 7)).toBe("2026-03-09");
  expect(shiftDate("2026-11-02", -7)).toBe("2026-10-26");
  expect(slot).toBe("2026-03-06/social/30/classic");
});
it("keeps planned exceptions and previous weeks when changing an old repeating template", () => {
  const old = newWeek("climbing", ["fri"]);
  localStorage.setItem("open-trainer:week:v1", JSON.stringify(old));
  const next = newWeek("easy", ["sat"]);
  const race = newWeek("bursts", ["tue"]);
  saveWeek(race, "2026-03-16");
  repeatWeek(next, "2026-03-09");
  repeatWeek(null, "2026-03-30");
  expect(loadWeek(monday)).toEqual(old);
  expect(loadWeek("2026-03-09")).toEqual(next);
  expect(loadWeek("2026-03-16")).toEqual(race);
  expect(loadWeek("2026-03-23")).toEqual(next);
  expect(loadWeek("2026-03-30")).toBeNull();
  expect(localStorage.getItem("open-trainer:week:v1")).toBe(JSON.stringify(old));
  localStorage.setItem("open-trainer:repeats:v1", '{"2026-03-09":45}');
  expect(() => loadWeek(monday)).toThrow();
});
it("offers completed workouts for manual pinning once and only within their week", () => {
  expect(recordingsFor([ride], monday, friday)).toEqual({ choices: [ride], pinned: false });
  const other = { ...ride, startedAt: new Date(2026, 2, 3, 7).toISOString() };
  expect(
    recordingsFor(
      [ride, { ...ride, simulator: true }, { ...ride, completed: false }, other],
      monday,
      friday,
    ),
  ).toEqual({ choices: [ride, other], pinned: false });
  expect(recordingsFor([ride], "2026-03-09", friday)).toBeUndefined();
  expect(
    recordingsFor([{ ...ride, plannedSlot: slot }], monday, sessionDay("tue", "social")),
  ).toBeUndefined();
  const done = { ...ride, plannedSlot: slot, startedAt: "2026-04-01T12:00:00Z" };
  expect(recordingsFor([done], monday, friday)).toEqual({ ride: done, pinned: true });
  expect(recordingsFor([ride, done], monday, friday)).toEqual({ ride: done, pinned: true });
  for (const bad of [{ simulator: true }, { completed: false }])
    expect(recordingsFor([{ ...done, ...bad }], monday, friday)).toBeUndefined();
});
it("retains the slot for reference power changes but rejects other workouts, times or spice", () => {
  const day: PlannedRide = { ...friday, preset: "hills" };
  const hills = createWorkout("hills", 30, 115);
  expect(matchesPlan(friday, createSession("social", 105))).toBe(true);
  expect(matchesPlan(friday, createSession("two-two"))).toBe(false);
  expect(matchesPlan(day, hills)).toBe(true);
  expect(matchesPlan(day, createWorkout("hills", 20, 115))).toBe(false);
  expect(matchesPlan(day, createWorkout("tempo", 30, 115))).toBe(false);
  const spicy = spiceWorkout(hills, "hills", 1, "hot");
  expect(matchesPlan(day, spicy)).toBe(false);
  expect(matchesPlan({ ...day, variant: "hot" }, spicy)).toBe(true);
});

it("marks a workout complete, keeps the ride on undo and handles a failed write", async () => {
  const { readFileSync } = await import("node:fs");
  const { showAgenda } = await import("../src/ui/week-agenda");
  const { saveRide, loadRide } = await import("../src/services");
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  await saveRide(ride);
  const plan = newWeek("easy", [friday]);
  showAgenda(plan, monday, 2, vi.fn());
  const toggleCompletion = async (label: string): Promise<void> => {
    const button = document.querySelector<HTMLButtonElement>(".pin-ride");
    if (!button) throw new Error("Expected a completion action");
    expect(button.textContent).toBe(label);
    await button.onclick?.call(button, new MouseEvent("click"));
  };
  expect(document.querySelector("#week-cue")?.textContent).toContain("Next ride · FRI");
  await toggleCompletion("Mark complete · Mar 4");
  expect(document.querySelector("#week-status")?.textContent).toBe(
    "Mar 6 workout marked complete.",
  );
  expect(document.querySelector("#week-cue")?.textContent).toBe(plan.review);
  expect(loadRide()?.plannedSlot).toBe(slot);
  expect(document.querySelector(".completed")?.textContent).toContain("Completed · Mar 4");
  await toggleCompletion("Undo completion");
  expect(loadRide()).toEqual(ride);
  expect(loadRide()?.plannedSlot).toBeUndefined();
  expect(document.querySelector("#week-progress")?.textContent).toBe("0 of 1 rides complete");
  vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
    throw new Error("full");
  });
  await toggleCompletion("Mark complete · Mar 4");
  expect(document.querySelector("#week-status")?.textContent).toContain("Could not update");
  expect(loadRide()?.plannedSlot).toBeUndefined();
  vi.restoreAllMocks();
});

it("only links the chosen recording when several saved rides match", async () => {
  const { readFileSync } = await import("node:fs");
  const { showAgenda } = await import("../src/ui/week-agenda");
  const { saveRide, trainerLog } = await import("../src/services");
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  const dialog = document.querySelector("#completion-picker");
  if (!(dialog instanceof HTMLDialogElement)) throw new Error("Missing picker");
  dialog.showModal = () => {
    dialog.open = true;
  };
  dialog.close = () => {
    dialog.open = false;
    dialog.dispatchEvent(new Event("close"));
  };
  const earlier = { ...ride, startedAt: new Date(2026, 2, 3, 7).toISOString(), effortRating: 4 };
  await saveRide(earlier);
  await saveRide(ride);
  const changed = vi.fn();
  const view = vi.fn();
  showAgenda(newWeek("easy", [friday]), monday, 2, vi.fn(), changed, view);
  const choose = document.querySelector<HTMLButtonElement>(".pin-ride");
  choose?.click();
  expect(dialog.open).toBe(true);
  expect(dialog.querySelectorAll(".ride-card")).toHaveLength(2);
  dialog.close();
  expect(changed).not.toHaveBeenCalled();
  choose?.click();
  const choices = Array.from(dialog.querySelectorAll<HTMLButtonElement>(".ride-card"));
  choices.find((b) => b.textContent.includes("Effort 4/10"))?.click();
  await vi.waitFor(() => expect(changed).toHaveBeenCalledOnce());
  expect(dialog.open).toBe(false);
  expect(trainerLog()).toEqual([ride, { ...earlier, plannedSlot: slot }]);
  document.querySelector<HTMLButtonElement>(".completed .week-purpose button")?.click();
  expect(view).toHaveBeenCalledWith(earlier.startedAt);
});

it("separates activity date from a pinned week even across a year boundary", () => {
  const late = {
    ...ride,
    startedAt: new Date(2027, 0, 4, 0, 2).toISOString(),
    plannedSlot: "2026-12-31/social/30/classic",
  };
  expect(recordedWeek(late)).toBe("2027-01-04");
  expect(plannedWeek(late)).toBe("2026-12-28");
  expect(plannedWeek({ ...late, plannedSlot: "2026-11-31/social/30/classic" })).toBeUndefined();
});
it("only offers empty matching slots in the recording week", () => {
  const tue = sessionDay("tue", "social");
  const week = newWeek("easy", [tue, friday, sessionDay("wed", "two-two")]);
  const records = [{ ...ride, plannedSlot: slot }];
  expect(availableSlots(ride, monday, week, records)).toEqual([tue]);
  expect(availableSlots(ride, "2026-03-09", week, records)).toEqual([]);
  for (const change of [{ plannedSlot: slot }, { completed: false }, { simulator: true }])
    expect(availableSlots({ ...ride, ...change }, monday, week, records)).toEqual([]);
});
it("can schedule the same workout family and spice, without silently replacing custom intervals", () => {
  const hills = createWorkout("hills", 20, 115);
  const hot = spiceWorkout(hills, "hills", 3, "hot");
  expect(repeatableDay(hot, "sun")).toMatchObject({
    preset: "hills",
    day: "sun",
    minutes: 20,
    variant: "hot",
  });
  expect(repeatableDay(createSession("social", 145), "fri")).toEqual(friday);
  for (const original of [hills, hot, createSession("social", 145)]) {
    const edited = {
      ...original,
      steps: original.steps.map((s) => ({ ...s, watts: s.watts + 1 })),
    };
    expect(repeatableDay(edited, "sun")).toBeUndefined();
  }
  expect(repeatableDay(createWorkout("free", 30, 100), "mon")).toBeUndefined();
  expect(repeatableDay({ ...hills, name: "My intervals" }, "mon")).toBeUndefined();
});
