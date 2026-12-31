import { SPICE_LEVEL_LABELS, spiceWorkout } from "../workout-spice";
import type { SpiceLevel, Workout, WorkoutMode } from "../workout";
import type { RideControlMode } from "../ride-control";
import { byId } from "./dom";

interface SpiceControls {
  apply(workout: Workout, mode: WorkoutMode, control: RideControlMode): Workout;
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
  const toggle = byId("spice-toggle", HTMLInputElement);
  const level = byId("spice-level", HTMLSelectElement);
  const shuffle = byId("spice-shuffle", HTMLButtonElement);
  const enabled = new Set<WorkoutMode>();
  const variations = new Map<WorkoutMode, number>();
  const levels = new Map<WorkoutMode, SpiceLevel>();
  toggle.addEventListener("change", () => {
    if (toggle.checked) enabled.add(currentMode());
    else enabled.delete(currentMode());
    refresh();
  });
  level.addEventListener("change", () => {
    if (level.value === "classic") {
      enabled.delete(currentMode());
      refresh();
      return;
    }
    if (level.value !== "mild" && level.value !== "spicy" && level.value !== "hot") return;
    levels.set(currentMode(), level.value);
    enabled.add(currentMode());
    refresh();
  });
  shuffle.addEventListener("click", () => {
    const mode = currentMode();
    variations.set(mode, ((variations.get(mode) ?? 1) % 9999) + 1);
    refresh();
  });
  return {
    apply(workout, mode, control): Workout {
      return control === "erg" && mode !== "free" && enabled.has(mode)
        ? spiceWorkout(workout, mode, variations.get(mode) ?? 1, levels.get(mode) ?? "spicy")
        : workout;
    },
    restore(workout): void {
      if (!workout.spice) return;
      enabled.add(workout.spice.mode);
      variations.set(workout.spice.mode, workout.spice.variation);
      levels.set(workout.spice.mode, workout.spice.level ?? "spicy");
    },
    update(workout, mode, control, locked, custom): void {
      const available = !custom && mode !== "free" && control === "erg";
      const effectiveLevel = workout.spice
        ? (workout.spice.level ?? "spicy")
        : (levels.get(mode) ?? "spicy");
      toggle.checked = Boolean(workout.spice);
      toggle.disabled = locked || !available;
      level.value = toggle.checked ? effectiveLevel : "classic";
      level.disabled = toggle.disabled;
      shuffle.disabled = toggle.disabled || !toggle.checked;
      byId("spice-setting").dataset.active = String(toggle.checked);
      byId("spice-setting").dataset.level = effectiveLevel;
      byId("spice-index").textContent = workout.spice
        ? `${SPICE_LEVEL_LABELS[workout.spice.level ?? "spicy"]} mix ${workout.spice.variation}`
        : "Classic";
      const pushes = workout.steps.filter((step) => step.effort === "hard").length;
      byId("spice-help").textContent = !available
        ? "Choose a timed ERG preset to use Spice."
        : mode === "city"
          ? `${pushes} ${pushes === 1 ? "sprint" : "sprints"} · ${Math.round(workout.steps.filter((step) => step.effort === "hard").reduce((sum, s) => sum + s.seconds, 0))}s of work · easy bends between`
          : workout.spice
            ? `${workout.steps.length} intervals · ${effectiveLevel === "mild" ? "Smooth changes" : effectiveLevel === "hot" ? "Sharp peaks and valleys" : "Rolling efforts"}`
            : "Remix the hills and recoveries. Same duration.";
    },
  };
}
