import { SPICE_LEVEL_LABELS, spiceWorkout } from "../workout-spice";
import { formatTime, type SpiceLevel, type Workout, type WorkoutMode } from "../workout";
import type { RideControlMode } from "../ride-control";
import { byId } from "./dom";

interface SpiceControls {
  apply(workout: Workout, mode: WorkoutMode, control: RideControlMode): Workout;
  plan(mode: WorkoutMode, level: SpiceLevel | "classic"): void;
  restore(workout: Workout): void;
  update(
    workout: Workout,
    mode: WorkoutMode,
    control: RideControlMode,
    locked: boolean,
    custom: boolean,
  ): void;
}

export function mountWorkoutSpice(
  currentMode: () => WorkoutMode,
  refresh: () => void,
): SpiceControls {
  const choices = (["classic", "mild", "spicy", "hot"] as const).map((value) => ({
    value,
    input: byId("spice-" + value, HTMLInputElement),
  }));
  const shuffle = byId("spice-shuffle", HTMLButtonElement);
  const variations = new Map<WorkoutMode, number>();
  const levels = new Map<WorkoutMode, SpiceLevel>();
  for (const { input, value } of choices)
    input.addEventListener("change", () => {
      if (value === "classic") levels.delete(currentMode());
      else levels.set(currentMode(), value);
      refresh();
    });
  shuffle.addEventListener("click", () => {
    const mode = currentMode();
    variations.set(mode, ((variations.get(mode) ?? 1) % 9999) + 1);
    refresh();
  });
  return {
    apply(workout, mode, control): Workout {
      const level = levels.get(mode);
      return control === "erg" && mode !== "free" && level
        ? spiceWorkout(workout, mode, variations.get(mode) ?? 1, level)
        : workout;
    },
    plan(mode, level) {
      variations.delete(mode);
      if (level === "classic") levels.delete(mode);
      else levels.set(mode, level);
    },
    restore(workout): void {
      if (!workout.spice) return;
      variations.set(workout.spice.mode, workout.spice.variation);
      levels.set(workout.spice.mode, workout.spice.level ?? "spicy");
    },
    update(workout, mode, control, locked, custom): void {
      const available = !custom && mode !== "free" && control === "erg";
      const effectiveLevel = workout.spice ? (workout.spice.level ?? "spicy") : "classic";
      for (const { input, value } of choices) {
        input.checked = effectiveLevel === value;
        input.disabled = locked || !available;
      }
      shuffle.hidden = !workout.spice;
      shuffle.disabled = locked || !available || shuffle.hidden;
      byId("spice-setting").hidden = !available;
      byId("spice-setting").dataset.level = effectiveLevel;
      byId("spice-index").textContent = workout.spice
        ? `${SPICE_LEVEL_LABELS[workout.spice.level ?? "spicy"]} mix ${workout.spice.variation}`
        : "";
      const pushes = workout.steps.filter((step) => step.effort === "hard");
      byId("spice-help").textContent = !available
        ? "Choose a timed ERG preset to use Spice."
        : mode === "city"
          ? `${pushes.length} ${pushes.length === 1 ? "sprint" : "sprints"} · ${formatTime(pushes.reduce((sum, s) => sum + s.seconds, 0))} total effort · easy bends between`
          : workout.spice
            ? `${workout.steps.length} intervals · ${effectiveLevel === "mild" ? "Smooth changes" : effectiveLevel === "hot" ? "Sharp peaks and valleys" : "Rolling efforts"}`
            : "Change the hills and recoveries, keep the duration.";
    },
  };
}
