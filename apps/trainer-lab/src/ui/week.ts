import { downloadText, loadWeek, readWeek, saveWeek } from "../services";
import { WORKOUT_OPTIONS } from "../workout";
import {
  days,
  durations,
  newWeek,
  variants,
  weeklyGoals,
  type Day,
  type PlannedRide,
  type TrainingWeek,
} from "../training-week";
import { byId, text } from "./dom";

function select(
  label: string,
  choices: readonly (readonly [string, string])[],
  value: string,
): HTMLSelectElement {
  const field = document.createElement("select");
  field.setAttribute("aria-label", label);
  for (const [id, name] of choices) field.add(new Option(name, id));
  field.value = value;
  return field;
}

function dayRow(
  day: Day,
  update: (next: Day) => void,
  preview: (ride: PlannedRide) => void,
): HTMLElement {
  const row = document.createElement("div");
  row.className = "week-row";
  const label = document.createElement("strong");
  label.textContent = day.day.toUpperCase();
  const timed = WORKOUT_OPTIONS.filter((item) => item.id !== "free");
  const rest = day.type === "rest";
  const preset = select(
    day.day + " workout",
    [["rest", "Rest"], ...timed.map((item) => [item.id, item.name] as const)],
    rest ? "rest" : day.preset,
  );
  const time = select(
    day.day + " duration",
    durations.map((m) => [String(m), String(m) + " min"]),
    rest ? "20" : String(day.minutes),
  );
  const spice = select(
    day.day + " spice",
    variants.map((v) => [v, v.charAt(0).toUpperCase() + v.slice(1)]),
    rest ? "classic" : day.variant,
  );
  const button = document.createElement("button");
  button.type = "button";
  button.className = "button subtle";
  button.textContent = "Preview";
  button.setAttribute("aria-label", "Preview " + day.day);
  function read(): Day {
    const picked = timed.find((item) => item.id === preset.value);
    if (!picked) return { day: day.day, type: "rest" };
    return {
      day: day.day,
      type: "ride",
      preset: picked.id,
      minutes: Number(time.value),
      variant: variants.find((v) => v === spice.value) ?? "classic",
      referenceWatts: "auto",
    };
  }
  function setRest(): void {
    const resting = preset.value === "rest";
    time.hidden = spice.hidden = button.hidden = resting;
    row.classList.toggle("rest", resting);
  }
  setRest();
  row.onchange = () => {
    setRest();
    update(read());
    row.querySelector("small")?.remove();
  };
  button.onclick = () => {
    const choice = read();
    if (choice.type === "ride") preview(choice);
  };
  row.append(label, preset, time, spice, button);
  if (!rest && day.purpose) {
    const note = document.createElement("small");
    note.textContent = day.purpose;
    row.append(note);
  }
  return row;
}

export function mountWeek(preview: (ride: PlannedRide) => void): void {
  const goal = byId("week-goal", HTMLSelectElement);
  for (const [key, option] of Object.entries(weeklyGoals)) goal.add(new Option(option.name, key));
  const file = byId("week-file", HTMLInputElement);
  const status = (message: string): void => text("week-status", message);
  let plan: TrainingWeek;
  let state: "example" | "draft" | "saved" = "example";
  const todayButton = byId("week-preview", HTMLButtonElement);
  try {
    const stored = loadWeek();
    if (stored) state = "saved";
    plan = stored ?? newWeek("aerobic-endurance", ["tue", "thu", "sat"]);
  } catch {
    plan = newWeek("easy", []);
    status("Saved week unavailable. Import a backup or create a new week.");
  }
  const today = (): string => days[(new Date().getDay() + 6) % 7] ?? "";
  function summarize(): void {
    const saved = state === "saved";
    text(
      "week-label",
      { example: "Example week", draft: "Draft week", saved: "Training week" }[state],
    );
    const rides = plan.days.filter((day) => day.type === "ride");
    const total = rides.reduce((sum, day) => sum + day.minutes, 0);
    text("week-total", `${rides.length} ${rides.length === 1 ? "ride" : "rides"} · ${total} min`);
    text("week-review", plan.name + " · " + plan.review);
    const session = rides.find((ride) => ride.day === today());
    const name = WORKOUT_OPTIONS.find((item) => item.id === session?.preset)?.name;
    text(
      "week-today",
      saved
        ? session
          ? `Today · ${name} · ${session.minutes} min`
          : "Today · Rest"
        : "Preview only",
    );
    todayButton.hidden = !saved || !session;
    todayButton.title = session ? `Preview today’s ${name} · ${session.minutes} min` : "";
    todayButton.onclick = () => {
      if (saved && session?.day === today()) preview(session);
      else summarize();
    };
  }
  function render(): void {
    goal.value = plan.goal;
    byId("week-days").replaceChildren(
      ...plan.days.map((day, i) =>
        dayRow(
          day,
          (next) => {
            plan.days[i] = next;
            state = "draft";
            summarize();
            status("Draft changed. Save week to keep it on this device.");
          },
          preview,
        ),
      ),
    );
    summarize();
  }
  goal.onchange = () => {
    state = "draft";
    const next = goal.value as TrainingWeek["goal"];
    plan = { ...plan, goal: next, name: weeklyGoals[next].name, review: weeklyGoals[next].review };
    summarize();
    status("Goal changed. Suggest rides to update your available days, or edit them yourself.");
  };
  byId("week-draft").onclick = () => {
    const available = plan.days.filter((day) => day.type === "ride");
    if (!available.length) {
      status("Choose a workout on at least one available day.");
      return;
    }
    state = "draft";
    plan = newWeek(plan.goal, available);
    render();
    status("Draft ready. Check your days and save to keep this week.");
  };
  byId("week-save").onclick = () => {
    try {
      saveWeek(plan);
      state = "saved";
      summarize();
      status("Week saved on this device.");
    } catch {
      status("Could not save on this device. Export your week to keep it.");
    }
  };
  byId("week-export").onclick = () =>
    downloadText(JSON.stringify(plan, null, 2), "open-trainer-week.json", "application/json");
  byId("week-import").onclick = () => file.click();
  file.onchange = () => {
    const upload = file.files?.[0];
    file.value = "";
    if (!upload) return;
    void readWeek(upload)
      .then((week) => {
        plan = week;
        state = "draft";
        render();
        status("Imported as a draft. Review it before saving.");
      })
      .catch(() =>
        status("Could not import that week. Use a valid seven-day Open Trainer JSON under 32 KB."),
      );
  };
  window.addEventListener("focus", summarize);
  render();
}
