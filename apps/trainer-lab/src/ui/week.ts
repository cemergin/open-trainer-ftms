import { downloadText, loadWeek, readWeek, saveWeek } from "../services";
import { isSessionId, SESSIONS, sessionById } from "../sessions";
import { WORKOUT_OPTIONS } from "../workout";
import {
  days,
  durations,
  exampleWeek,
  newWeek,
  sessionDay,
  variants,
  weekExamples,
  weeklyGoals,
  type Day,
  type PlannedRide,
  type TrainingWeek,
} from "../training-week";
import { byId, text } from "./dom";
import "./week-examples.css";

const flexible = WORKOUT_OPTIONS.filter((item) => item.id !== "free");
const workouts = [...flexible, ...SESSIONS];

function weekTotal(plan: TrainingWeek): string {
  const rides = plan.days.filter((day) => day.type === "ride");
  const total = rides.reduce((sum, day) => sum + day.minutes, 0);
  return `${rides.length} ${rides.length === 1 ? "ride" : "rides"} · ${total} min`;
}

function exampleCards(load: (week: TrainingWeek) => void): HTMLElement {
  const gallery = document.createElement("div");
  gallery.className = "ride-cards week-examples";
  gallery.setAttribute("role", "group");
  gallery.setAttribute("aria-label", "Indoor training weeks");
  for (const example of weekExamples) {
    const plan = exampleWeek(example);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button subtle ride-card";
    const title = document.createElement("strong");
    title.textContent = plan.name;
    const total = document.createElement("small");
    total.textContent = weekTotal(plan);
    const focus = document.createElement("span");
    focus.className = "ride-detail";
    focus.textContent = example.focus;
    const strip = document.createElement("span");
    strip.className = "week-strip";
    const schedule = plan.days.map((slot) => {
      const cell = document.createElement("span");
      const day = slot.day.toUpperCase();
      const time = document.createElement("b");
      cell.append(day, time);
      const riding = slot.type === "ride";
      time.textContent = riding ? String(slot.minutes) : "–";
      if (riding) cell.className = "scheduled";
      const session = riding && isSessionId(slot.preset) ? sessionById(slot.preset) : null;
      cell.title = session ? `${day} · ${session.name} · ${session.minutes} min` : `${day} · Rest`;
      strip.append(cell);
      return cell.title;
    });
    button.setAttribute("aria-description", `${schedule.join(". ")}. Use as draft`);
    button.append(title, total, focus, strip);
    button.onclick = () => load(exampleWeek(example));
    gallery.append(button);
  }
  return gallery;
}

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

function workoutGroup(
  label: string,
  options: typeof flexible | typeof SESSIONS,
): HTMLOptGroupElement {
  const group = document.createElement("optgroup");
  group.label = label;
  for (const option of options) group.append(new Option(option.name, option.id));
  return group;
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
  const rest = day.type === "rest";
  const preset = select(day.day + " workout", [["rest", "Rest"]], "rest");
  preset.append(workoutGroup("Fixed sessions", SESSIONS), workoutGroup("Flexible rides", flexible));
  if (!rest) preset.value = day.preset;
  const time = select(
    day.day + " duration",
    durations.map((m) => [String(m), String(m) + " min"]),
    rest || isSessionId(day.preset) ? "20" : String(day.minutes),
  );
  const fixed = document.createElement("span");
  fixed.className = "week-fixed";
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
    if (isSessionId(preset.value)) return sessionDay(day.day, preset.value);
    const picked = flexible.find((item) => item.id === preset.value);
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
  function showControls(): void {
    const resting = preset.value === "rest";
    const session = isSessionId(preset.value) ? sessionById(preset.value) : null;
    button.hidden = resting;
    time.hidden = spice.hidden = resting || !!session;
    fixed.hidden = !session;
    if (session) fixed.textContent = `${session.minutes} min · ${session.set}`;
    row.classList.toggle("rest", resting);
  }
  showControls();
  row.onchange = () => {
    showControls();
    update(read());
    row.querySelector("small")?.remove();
  };
  button.onclick = () => {
    const choice = read();
    if (choice.type === "ride") preview(choice);
  };
  row.append(label, preset, time, spice, fixed, button);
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
    text("week-total", weekTotal(plan));
    text("week-review", plan.name + " · " + plan.review);
    const day = today();
    const session = plan.days.find(
      (ride): ride is PlannedRide => ride.type === "ride" && ride.day === day,
    );
    const name = workouts.find((item) => item.id === session?.preset)?.name;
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
  const help = document.createElement("p");
  help.textContent =
    "Choose a week to replace the draft. Each day shows minutes or a dash for rest.";
  const examples = exampleCards((week) => {
    plan = week;
    state = "draft";
    render();
    status(`${plan.name} loaded as a draft. Edit your days, then save the week.`);
  });
  byId("week-panel").querySelector(".tool-content")?.prepend(help, examples, byId("week-status"));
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
    if (available.every((ride) => isSessionId(ride.preset))) {
      status("All rides are fixed. Choose a flexible ride on a day you’d like to change.");
      return;
    }
    state = "draft";
    plan = newWeek(plan.goal, available);
    render();
    const goalPreset = weeklyGoals[plan.goal].preset;
    const added = plan.days.some((d) => d.type === "ride" && d.preset === goalPreset);
    status(
      added
        ? "Draft ready. Check your days and save to keep this week."
        : "No room for another effort. Leave a day between efforts to add one.",
    );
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
