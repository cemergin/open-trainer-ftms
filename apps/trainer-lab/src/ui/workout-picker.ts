import { durations } from "../training-week";
import { WORKOUT_OPTIONS, type WorkoutMode } from "../workout";

const profiles = {
  sun: "M1 15L6 7H26L31 15",
  zap: "M1 15H3V4H6V15H9V4H12V15H15V4H18V15H21V4H24V15H27V4H30V15",
  leaf: "M1 15Q16 7 31 15",
  wind: "M1 15L7 10H12L15 4H25L31 15",
  activity: "M1 15L6 7 11 14 17 4 22 13 27 7 31 15",
  mountain: "M1 15L7 11 10 12 16 7 19 8 24 2 31 15",
  infinity: "M16 10C5 -5 -6 24 11 15L21 5C38 -4 27 25 16 10",
  city: "M1 15H4L6 2 8 15H14L16 2 18 15H24L26 2 28 15H31",
};
function workoutIcon(path: string): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const line = document.createElementNS(svg.namespaceURI, "path");
  svg.setAttribute("viewBox", "0 0 32 20");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("option-icon");
  line.setAttribute("d", path);
  line.setAttribute("fill", "none");
  line.setAttribute("stroke", "currentColor");
  line.setAttribute("stroke-width", "2");
  line.setAttribute("stroke-linejoin", "round");
  svg.append(line);
  return svg;
}

export function mountWorkoutPicker(
  fieldset: HTMLFieldSetElement,
  duration: HTMLSelectElement,
): void {
  for (const m of durations)
    duration.add(new Option(`${m} minutes`, String(m), m === 30, m === 30));
  for (const option of WORKOUT_OPTIONS) {
    const label = document.createElement("label");
    label.className = "workout-option";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "workout";
    input.value = option.id;
    input.checked = option.id === "endurance";
    const icon = workoutIcon(profiles[option.icon]);
    label.title = option.description;
    const copy = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = option.name;
    const focus = document.createElement("small");
    focus.textContent = option.focus;
    const description = document.createElement("small");
    description.className = "sr-only";
    description.textContent = option.description;
    copy.append(title, focus, description);
    label.append(input, icon, copy);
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
