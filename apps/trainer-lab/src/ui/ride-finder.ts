import { loadWorkoutProfiles } from "../services";
import { WORKOUT_OPTIONS, formatTime, type Workout, type WorkoutMode } from "../workout";
import { workoutFromProfile } from "../workout-profile";
import { selectPreset } from "./workout-picker";
import { profileBar } from "./workout-profile";
import { byId, text } from "./dom";

const shapes: Record<WorkoutMode, string> = {
  endurance: "flat steady",
  intervals: "peaks bursts intervals",
  recovery: "flat gentle",
  tempo: "plateau sustained",
  hills: "rolling peaks",
  mountain: "ramp peak",
  city: "sprints bursts",
  free: "open unlimited",
};
const goals: Record<string, readonly WorkoutMode[]> = {
  "Build cardio": ["endurance", "tempo", "intervals"],
  "Ride longer": ["endurance", "hills", "mountain"],
  "Climb stronger": ["hills", "mountain"],
  "Practice bursts": ["city", "intervals"],
  "Take it easy": ["recovery", "free"],
};

function rideCard(ride: Workout, detail: string, choose: () => void): HTMLButtonElement {
  const card = document.createElement("button");
  card.className = "button subtle";
  card.onclick = choose;
  const title = document.createElement("strong");
  title.textContent = ride.name;
  const duration = document.createElement("small");
  duration.textContent = ride.seconds === null ? "OPEN" : formatTime(ride.seconds);
  const profile = document.createElement("span");
  profile.className = "workout-profile";
  profile.setAttribute("aria-hidden", "true");
  const max = Math.max(100, ...ride.steps.flatMap((s) => [s.watts, s.endWatts ?? s.watts]));
  for (const step of ride.steps)
    profile.append(profileBar(step, step.watts, step.endWatts ?? step.watts, max, true));
  const copy = document.createElement("span");
  copy.className = "muted";
  copy.textContent = detail;
  card.append(title, duration, profile, copy);
  return card;
}

export function mountRideFinder(
  options: HTMLFieldSetElement,
  duration: HTMLSelectElement,
  preset: (mode: WorkoutMode, minutes: number) => Workout,
  chooseSaved: (workout: Workout) => void,
): void {
  const dialog = byId("ride-finder", HTMLDialogElement);
  const query = byId("ride-query", HTMLInputElement);
  const minutes = byId("ride-minutes", HTMLSelectElement);
  const results = byId("ride-results");
  const filters = byId("ride-goals");
  const saved = "Saved";
  let goal = "All";
  let favorites: Workout[] = [];
  let storageError = false;
  minutes.replaceChildren(...Array.from(duration.options, (o) => o.cloneNode(true)));

  function choose(id: WorkoutMode): void {
    if (options.disabled) return;
    dialog.close();
    selectPreset(options, duration, id, minutes.value);
  }

  function render(): void {
    const words = query.value.toLowerCase().trim().split(/\s+/);
    const matches = (value: string): boolean =>
      words.every((word) => value.toLowerCase().includes(word));
    const showingSaved = goal === saved;
    minutes.disabled = showingSaved;
    results.replaceChildren();
    for (const button of filters.querySelectorAll("button")) {
      const selected = button.textContent === goal;
      button.setAttribute("aria-pressed", String(selected));
      button.className = selected ? "button primary" : "button subtle";
    }
    if (showingSaved) {
      for (const workout of favorites.filter((w) => matches(w.name))) {
        results.append(
          rideCard(workout, `Saved · ${workout.steps.length} intervals`, () => {
            if (options.disabled) return;
            dialog.close();
            chooseSaved(workout);
          }),
        );
      }
    } else {
      for (const item of WORKOUT_OPTIONS) {
        const tags = Object.keys(goals).filter((key) => goals[key]?.includes(item.id));
        if (goal !== "All" && !tags.includes(goal)) continue;
        if (!matches([item.name, item.focus, item.description, shapes[item.id], ...tags].join(" ")))
          continue;
        results.append(
          rideCard(preset(item.id, Number(minutes.value)), item.description, () => choose(item.id)),
        );
      }
    }
    const count = results.childElementCount;
    let status = count
      ? `${count} ${count === 1 ? "ride" : "rides"} · Select to preview. Resistance stays unchanged.`
      : "No matches. Try a different goal or search.";
    if (showingSaved && !favorites.length)
      status = storageError
        ? "Saved workouts couldn’t be read. Presets are still available."
        : "Save a favorite in Workout studio to see it here.";
    text("finder-status", status);
  }

  for (const label of ["All", ...Object.keys(goals), saved]) {
    const button = document.createElement("button");
    button.textContent = label;
    button.onclick = () => {
      goal = label;
      render();
    };
    filters.append(button);
  }
  query.oninput = render;
  minutes.onchange = render;
  byId("find-ride").onclick = () => {
    if (options.disabled) return;
    const power = byId("base-power", HTMLInputElement);
    if (!power.disabled && !power.reportValidity()) return;
    goal = "All";
    minutes.value = duration.value;
    query.value = "";
    storageError = false;
    try {
      favorites = loadWorkoutProfiles().map(workoutFromProfile);
    } catch {
      storageError = true;
      favorites = [];
    }
    render();
    dialog.showModal();
    dialog.scrollTop = 0;
    query.focus();
  };
}
