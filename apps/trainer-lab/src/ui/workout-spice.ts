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

function spicePreview(workout: Workout, mode: WorkoutMode): string {
  const pushes = workout.steps.filter((step) => step.effort === "hard");
  const minutes = pushes.filter(
    (step) => step.seconds === 60 && step.name.startsWith("Sprint · "),
  ).length;
  if (minutes > 0) {
    const short = pushes.length - minutes;
    const detail =
      mode === "city" ? `${short} short ${short === 1 ? "push" : "pushes"}` : "recover after each";
    return `${minutes} × 1 min ${minutes === 1 ? "sprint" : "sprints"} · ${detail}`;
  }
  if (mode === "city")
    return `${pushes.length} short ${pushes.length === 1 ? "push" : "pushes"} · ${formatTime(pushes.reduce((sum, s) => sum + s.seconds, 0))} total effort`;
  if (mode === "recovery") return "Easy steps throughout · no sprints";
  if (workout.spice) return "Gentle changes · fixed watts per step";
  return "Fixed targets · choose Spicy or Hot for 1 min sprints";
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
      byId("spice-help").textContent = available
        ? spicePreview(workout, mode)
        : "Choose a timed ERG preset to use Spice.";
    },
  };
}
