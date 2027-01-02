import { downloadText, loadWeek, readWeek, saveWeek } from "../services";
import { isSessionId, SESSIONS, sessionById } from "../sessions";
import { WORKOUT_OPTIONS } from "../workout";
import {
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
import { localDay, rideLabel, showAgenda } from "./week-agenda";
import "./week-examples.css";

const flexible = WORKOUT_OPTIONS.filter((item) => item.id !== "free");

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

function dayRow(day: Day, update: (next: Day) => void): HTMLElement {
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
  row.append(label, preset, time, spice, fixed);
  if (!rest && day.purpose) {
    const note = document.createElement("small");
    note.textContent = day.purpose;
    row.append(note);
  }
  return row;
}

function initialWeek(): TrainingWeek {
  return newWeek("aerobic-endurance", ["tue", "thu", "sat"]);
}

export function mountWeek(setup: (ride: PlannedRide) => void): void {
  const goal = byId("week-goal", HTMLSelectElement);
  for (const [key, option] of Object.entries(weeklyGoals)) goal.add(new Option(option.name, key));
  const file = byId("week-file", HTMLInputElement);
  const status = (message: string): void => text("week-status", message);
  const shortcut = byId("week-preview", HTMLButtonElement);
  let saved: TrainingWeek | undefined;
  try {
    saved = loadWeek() ?? undefined;
  } catch {
    status("Saved week unavailable. Import a backup or create a new week.");
  }
  let plan = saved ?? initialWeek();
  let state: "example" | "draft" | "saved" = saved ? "saved" : "example";
  let today = localDay();
  function summarize(): void {
    text(
      "week-label",
      state === "saved" ? plan.name : state === "draft" ? "Draft week" : "Example week",
    );
    text("week-total", weekTotal(plan));
    text(
      "week-today",
      state === "saved"
        ? "Today · " + rideLabel(plan.days[today])
        : state === "draft"
          ? plan.name
          : "Plan your week",
    );
    const ride = saved?.days[today];
    shortcut.hidden = ride?.type !== "ride";
    text("week-preview", state === "saved" ? "Today’s ride" : "Saved ride today");
    shortcut.title = ride ? "Set up today’s saved ride · " + rideLabel(ride) : "";
    byId("week-cancel").hidden = state === "example";
  }
  function render(): void {
    summarize();
    const editing = state !== "saved";
    byId("week-editor").hidden = !editing;
    byId("week-example").hidden = !editing;
    byId("week-edit").hidden = editing;
    byId("week-agenda").hidden = editing;
    if (!editing) {
      showAgenda(plan, today, setupDay);
      return;
    }
    text(
      "week-help",
      saved
        ? "Choose a template or edit the days below. Your saved week stays in place until you save."
        : "Choose a template or edit the days below. Numbers show minutes. A dash means rest.",
    );
    text("week-cancel", saved ? "Discard changes" : "Reset draft");
    goal.value = plan.goal;
    byId("week-days").replaceChildren(
      ...plan.days.map((day, i) =>
        dayRow(day, (next) => {
          plan.days[i] = next;
          state = "draft";
          summarize();
          status("Draft changed. Save week to keep it on this device.");
        }),
      ),
    );
  }
  function edit(week: TrainingWeek, message: string): void {
    plan = week;
    state = "draft";
    render();
    status(message);
  }
  function refreshDay(): void {
    if (today === localDay()) return;
    today = localDay();
    if (state === "saved") render();
    else summarize();
  }
  function setupDay(ride: PlannedRide): void {
    if (today === localDay()) setup(ride);
    else refreshDay();
  }
  shortcut.onclick = () => {
    const ride = saved?.days[today];
    if (ride?.type === "ride") setupDay(ride);
  };
  byId("week-help").after(
    exampleCards((week) =>
      edit(week, week.name + " loaded as a draft. Edit your days, then save the week."),
    ),
  );
  byId("week-edit").onclick = () => {
    if (!saved) return;
    edit(structuredClone(saved), "");
    goal.focus({ preventScroll: true });
    byId("week-panel").scrollIntoView({ block: "start" });
  };
  byId("week-cancel").onclick = () => {
    plan = saved ?? initialWeek();
    state = saved ? "saved" : "example";
    render();
    status("Draft discarded.");
    byId(saved ? "week-title" : "week-goal").focus();
  };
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
        : "Your week already has a demanding session. Flexible days stay steady.",
    );
  };
  byId("week-save").onclick = () => {
    try {
      saveWeek(plan);
    } catch {
      status("Could not save on this device. Export your week to keep it.");
      return;
    }
    saved = plan;
    state = "saved";
    render();
    byId("week-title").focus({ preventScroll: true });
    byId("week-panel").scrollIntoView({ block: "nearest" });
    status("Week saved on this device.");
  };
  byId("week-export").onclick = () =>
    downloadText(JSON.stringify(plan, null, 2), "open-trainer-week.json", "application/json");
  byId("week-import").onclick = () => file.click();
  file.onchange = () => {
    const upload = file.files?.[0];
    file.value = "";
    if (!upload) return;
    void readWeek(upload)
      .then((week) => edit(week, "Imported as a draft. Review it before saving."))
      .catch(() =>
        status("Could not import that week. Use a valid seven-day Open Trainer JSON under 32 KB."),
      );
  };
  window.addEventListener("focus", refreshDay);
  byId("week-panel").addEventListener("toggle", refreshDay);
  render();
}
