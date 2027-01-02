// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { createWorkout } from "../src/workout";
import { profileFromWorkout } from "../src/workout-profile";
import { saveWorkoutProfile } from "../src/services";
import { byId } from "../src/ui/dom";
import { mountWorkoutPicker, selectPreset } from "../src/ui/workout-picker";
import { mountInlineFinder, mountRideFinder } from "../src/ui/ride-finder";

function setup(): {
  options: HTMLFieldSetElement;
  minutes: HTMLSelectElement;
  dialog: HTMLDialogElement;
  choose: ReturnType<typeof vi.fn>;
  session: ReturnType<typeof vi.fn>;
  filter: (goal: string) => void;
  results: () => HTMLButtonElement[];
} {
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  const options = byId("workout-options", HTMLFieldSetElement);
  const minutes = byId("duration", HTMLSelectElement);
  const dialog = byId("ride-finder", HTMLDialogElement);
  dialog.showModal = () => {
    dialog.open = true;
  };
  dialog.close = () => {
    dialog.open = false;
  };
  const choose = vi.fn();
  mountWorkoutPicker(options, minutes);
  const session = vi.fn();
  mountRideFinder(options, minutes, (id, m) => createWorkout(id, m, 100), choose, session);
  byId("find-ride").click();
  const filter = (goal: string): void =>
    byId("ride-goals")
      .querySelectorAll("button")
      .forEach((button) => {
        if (button.textContent === goal) button.click();
      });
  const results = (): HTMLButtonElement[] =>
    Array.from(byId("ride-results").querySelectorAll("button"));
  return { options, minutes, dialog, choose, session, filter, results };
}
afterEach(() => {
  localStorage.clear();
});

it("searches shapes and goals, then changes only the chosen preset and duration", () => {
  const { options, minutes, dialog, choose, filter, results } = setup();
  expect(results()).toHaveLength(8);
  filter("Climb stronger");
  expect(results()).toHaveLength(2);
  const query = byId("ride-query", HTMLInputElement);
  query.value = "RAMP climb";
  query.dispatchEvent(new Event("input"));
  expect(results()).toHaveLength(1);
  const length = byId("ride-minutes", HTMLSelectElement);
  length.value = "15";
  length.dispatchEvent(new Event("change"));
  expect(minutes.value).toBe("30");
  results()[0]?.click();
  expect(dialog.open).toBe(false);
  expect(minutes.value).toBe("15");
  expect(options.querySelector<HTMLInputElement>("input:checked")?.value).toBe("mountain");
  expect(choose).not.toHaveBeenCalled();
});

it("preserves the duration of a saved plan and renders user text literally", () => {
  const workout = createWorkout("tempo", 40, 100);
  workout.name = "<b>Own ride</b>";
  saveWorkoutProfile(profileFromWorkout(workout, "favorite"));
  const { filter, results, choose } = setup();
  filter("Saved");
  expect(results()[0]?.querySelector("b")).toBeNull();
  results()[0]?.click();
  expect(choose).toHaveBeenCalledWith(
    expect.objectContaining({ name: workout.name, seconds: 2400 }),
  );
});

it("keeps presets available when storage cannot be read and blocks changes while locked", () => {
  localStorage.setItem("open-trainer:workouts:v1", "!");
  const { filter, results, options, dialog } = setup();
  filter("Saved");
  expect(byId("finder-status").textContent).toContain("couldn’t be read");
  filter("All");
  expect(results()).toHaveLength(8);
  options.disabled = true;
  results()[1]?.click();
  expect(dialog.open).toBe(true);
  expect(options.querySelector<HTMLInputElement>("input:checked")?.value).toBe("endurance");
});

it("keeps inline filtering separate from selection and reveals an outside preview", () => {
  const { options, minutes, dialog, choose } = setup();
  dialog.close();
  const update = mountInlineFinder(options, minutes, (id, m) => createWorkout(id, m, 105), choose);
  const workout = createWorkout("endurance", 30, 105);
  update(workout, "erg", "105");
  const profile = options.querySelector(".workout-profile");
  update(workout, "erg", "105");
  expect(options.querySelector(".workout-profile")).toBe(profile);
  const goals = byId("setup-goals");
  goals.querySelector<HTMLButtonElement>('[title="Climb stronger"]')?.click();
  expect(options.querySelectorAll("label:not([hidden])")).toHaveLength(2);
  expect(byId("setup-status").textContent).toContain("Steady ride");
  expect(options.querySelector<HTMLInputElement>("input:checked")?.value).toBe("endurance");
  selectPreset(options, minutes, "city", "40");
  update(createWorkout("city", 40, 105), "erg", "105");
  expect(options.querySelectorAll("label:not([hidden])")).toHaveLength(8);
  expect(options.querySelector("label:has(:checked) small")?.textContent).toBe("40:00");
  expect(byId("setup-status").hidden).toBe(true);
  expect(document.activeElement).toBe(options.querySelector("input:checked"));
  expect(choose).not.toHaveBeenCalled();
});

it("refreshes inline saved rides, guards locked choices and restores the presets", () => {
  const { options, minutes, dialog, choose } = setup();
  dialog.close();
  mountInlineFinder(options, minutes, (id, m) => createWorkout(id, m, 100), choose);
  byId("setup-goals").querySelector<HTMLButtonElement>('[title="Saved"]')?.click();
  expect(byId("setup-status").textContent).toContain("Save a favorite");
  saveWorkoutProfile(profileFromWorkout(createWorkout("tempo", 40, 100), "fav"));
  byId("workout-editor").dispatchEvent(new Event("favorites-changed"));
  const saved = byId("saved-rides").querySelector("button");
  expect(saved?.textContent).toContain("40:00");
  options.disabled = true;
  saved?.click();
  expect(choose).not.toHaveBeenCalled();
  options.disabled = false;
  saved?.click();
  expect(choose).toHaveBeenCalledWith(expect.objectContaining({ seconds: 2400 }));
  byId("clear-custom").click();
  expect(options.hidden).toBe(false);
  expect(byId("saved-rides").hidden).toBe(true);
});

it("searches session aliases within a goal and respects a locked workout", () => {
  const { filter, options, session, results, dialog } = setup();
  const query = byId("ride-query", HTMLInputElement);
  filter("Take it easy");
  query.value = "2 by 2";
  query.dispatchEvent(new Event("input"));
  expect(results()).toHaveLength(0);
  filter("Practice bursts");
  expect(results()).toHaveLength(1);
  options.disabled = true;
  results()[0]?.click();
  expect(session).not.toHaveBeenCalled();
  options.disabled = false;
  results()[0]?.click();
  expect(session).toHaveBeenCalledWith("two-two");
  expect(dialog.open).toBe(false);
});
