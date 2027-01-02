import { durations } from "../training-week";
import { WORKOUT_OPTIONS, type WorkoutMode } from "../workout";

export function mountWorkoutPicker(
  fieldset: HTMLFieldSetElement,
  duration: HTMLSelectElement,
): void {
  for (const m of durations)
    duration.add(new Option(`${m} minutes`, String(m), m === 30, m === 30));
  for (const option of WORKOUT_OPTIONS) {
    const label = document.createElement("label");
    label.className = "ride-card workout-option";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "workout";
    input.value = option.id;
    input.checked = option.id === "endurance";
    input.setAttribute("aria-label", option.name + " · " + option.focus);
    label.title = option.description;
    label.append(input);
    fieldset.append(label);
  }
}

export function selectPreset(
  options: HTMLFieldSetElement,
  duration: HTMLSelectElement,
  id: WorkoutMode,
  minutes: string,
): void {
  const radio = options.querySelector<HTMLInputElement>(`input[value="${id}"]`);
  if (!radio || options.disabled) return;
  if (id !== "free") duration.value = minutes;
  radio.checked = true;
  radio.dispatchEvent(new Event("input", { bubbles: true }));
  radio.focus({ preventScroll: true });
}
