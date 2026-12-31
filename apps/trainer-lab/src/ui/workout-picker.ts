import { WORKOUT_OPTIONS } from "../workout";

const icons: Record<string, string> = {
  sun: "24442",
  zap: "25252",
  leaf: "12221",
  wind: "23432",
  activity: "24353",
  mountain: "23452",
  infinity: "33333",
  city: "51515",
};

export function mountWorkoutPicker(fieldset: HTMLFieldSetElement): void {
  for (const option of WORKOUT_OPTIONS) {
    const label = document.createElement("label");
    label.className = "workout-option";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "workout";
    input.value = option.id;
    input.checked = option.id === "endurance";
    const icon = document.createElement("span");
    icon.className = "option-icon";
    icon.setAttribute("aria-hidden", "true");
    for (const height of icons[option.icon] ?? "33333") {
      const bar = document.createElement("i");
      bar.style.height = `${Number(height) * 3}px`;
      icon.append(bar);
    }
    label.title = option.description;
    const copy = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = option.name;
    const description = document.createElement("small");
    description.className = "sr-only";
    description.textContent = option.description;
    copy.append(title, description);
    label.append(input, icon, copy);
    fieldset.append(label);
  }
}
