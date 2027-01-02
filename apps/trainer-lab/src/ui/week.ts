import { closeCompletionPicker } from "./completion-picker";
import { renderWeekLog } from "./workout-log";
import { mountProgram } from "./program";
import {
  downloadText,
  loadWeek,
  trainerLog,
  onWeekChange,
  readWeek,
  saveWeek,
  repeatingWeek,
  repeatWeek,
} from "../services";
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
import { localDay, thisMonday, shiftDate, shortDate, slotKey, pinnedRide } from "../week-calendar";
import { dayProfile, dayStamp, rideLabel, showAgenda } from "./week-agenda";
import "./week-examples.css";

const flexible = WORKOUT_OPTIONS.filter((item) => item.id !== "free");

function weekTotal(plan: TrainingWeek): string {
  const rides = plan.days.filter((day) => day.type === "ride");
  const total = rides.reduce((sum, day) => sum + day.minutes, 0);
  return `${rides.length} ${rides.length === 1 ? "ride" : "rides"} · ${total} min`;
}

function markTemplate(plan: TrainingWeek): void {
  const chosen = weekExamples.find((example) => example.name === plan.name);
  const match =
    chosen &&
    plan.days.every((day) => {
      const entry = chosen.rides[day.day];
      return day.type === "ride" ? entry?.[0] === day.preset : !entry;
    });
  for (const card of document.querySelectorAll<HTMLElement>("[data-example]"))
    card.setAttribute("aria-pressed", String(!!match && card.dataset.example === plan.name));
}

function exampleCards(load: (week: TrainingWeek) => void): HTMLElement {
  const gallery = document.createElement("div");
  gallery.className = "week-examples";
  gallery.setAttribute("role", "group");
  gallery.setAttribute("aria-label", "Indoor training weeks");
  for (const example of weekExamples) {
    const plan = exampleWeek(example);
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.example = plan.name;
    button.className = "week-template";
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
      if (riding) {
        cell.className = "scheduled";
        cell.style.setProperty("--duration", String(slot.minutes / 60));
      }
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

function dayRow(day: Day, date: string, today: boolean, update: (next: Day) => void): HTMLElement {
  const row = document.createElement("div");
  row.className = "week-row";
  const label = dayStamp(day, date, today);
  label.id = "schedule-" + day.day;
  const graph = document.createElement("span");
  graph.className = "day-profile";
  graph.setAttribute("aria-hidden", "true");
  const rest = day.type === "rest";
  const preset = select(day.day + " workout", [["rest", "Rest"]], "rest");
  row.setAttribute("role", "group");
  row.setAttribute("aria-labelledby", label.id);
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
  function showControls(selection: Day): void {
    const resting = preset.value === "rest";
    const session = isSessionId(preset.value) ? sessionById(preset.value) : null;
    time.hidden = spice.hidden = resting || !!session;
    fixed.hidden = !session;
    if (session) fixed.textContent = `${session.minutes} min · ${session.set}`;
    row.classList.toggle("rest", resting);
    graph.replaceChildren();
    if (selection.type === "ride") graph.append(dayProfile(selection));
  }
  showControls(day);
  row.onchange = () => {
    const next = read();
    showControls(next);
    update(next);
  };
  row.append(label, preset, time, spice, fixed, graph);
  return row;
}

function initialWeek(): TrainingWeek {
  return newWeek("aerobic-endurance", ["tue", "thu", "sat"]);
}

export function updateToday(): { day: Day | undefined; completed: string | undefined } {
  const monday = thisMonday();
  let day: Day | undefined;
  try {
    day = loadWeek(monday)?.days[localDay()];
  } catch {
    day = undefined;
  }
  const completed =
    day?.type === "ride" ? pinnedRide(trainerLog(), slotKey(monday, day))?.startedAt : undefined;
  const shortcut = byId("load-today", HTMLButtonElement);
  shortcut.hidden = day?.type !== "ride";
  shortcut.dataset.slot = day?.type === "ride" ? slotKey(monday, day) : "";
  byId("planned-ride").hidden = shortcut.hidden;
  text("plan-context", (completed ? "Today ✓ · " : "Today · ") + rideLabel(day));
  shortcut.textContent = completed ? "View ride" : "Load today";
  shortcut.title =
    (completed ? "View today’s completed ride · " : "Load today’s saved ride · ") + rideLabel(day);
  return { day, completed };
}
export function mountWeek(
  setup: (ride: PlannedRide, monday: string) => void,
  openRecord?: (startedAt: string) => void,
): (monday?: string, addition?: PlannedRide) => void {
  const goal = byId("week-goal", HTMLSelectElement);
  for (const [key, option] of Object.entries(weeklyGoals)) goal.add(new Option(option.name, key));
  const file = byId("week-file", HTMLInputElement);
  const status = (message: string): void => text("week-status", message);
  const shortcut = byId("load-today", HTMLButtonElement);
  const repeat = byId("week-repeat", HTMLButtonElement);
  const drafts = new Map<string, TrainingWeek>();
  let monday = thisMonday();
  let saved: TrainingWeek | undefined;
  let plan: TrainingWeek;
  let state: "example" | "draft" | "saved";
  let today = localDay();
  let current = monday;
  let repeating = false;

  const suggest = mountProgram(
    () => monday,
    (date) => drafts.has(date) || (date === monday && state === "draft"),
    (date, proposal) => {
      navigate(date);
      if (proposal)
        edit(proposal, "Suggested draft. Save week to apply or discard to keep the original.");
      byId("week-title").focus();
    },
  );
  function summarize(): void {
    if (state !== "saved") markTemplate(plan);
    text(
      "week-title",
      shortDate(monday) +
        " – " +
        shortDate(shiftDate(monday, 6)) +
        ", " +
        shiftDate(monday, 6).slice(0, 4),
    );
    text(
      "week-label",
      state === "saved" ? plan.name : state === "draft" ? "Draft week" : "Example week",
    );
    text("week-total", weekTotal(plan));
    text(
      "week-today",
      state === "saved"
        ? today < 0
          ? ""
          : "Today · " + rideLabel(plan.days[today])
        : state === "draft"
          ? plan.name
          : "",
    );
    text(
      "week-source",
      state !== "saved" ? "Not saved" : repeating ? "Repeats weekly" : "Saved on this device",
    );
    byId("week-cancel").hidden = state === "example";
    byId("week-current", HTMLButtonElement).disabled = monday === current;
    repeat.hidden = state !== "saved" || monday < current;
    repeat.textContent = repeating ? "Stop repeating" : "Repeat weekly";
  }
  function navigate(next: string): void {
    if (state === "draft") drafts.set(monday, plan);
    current = thisMonday();
    monday = next;
    today = monday === current ? localDay() : -1;
    status("");
    saved = undefined;
    repeating = false;
    try {
      saved = loadWeek(monday) ?? undefined;
      repeating =
        !!saved && JSON.stringify(repeatingWeek(shiftDate(monday, 7))) === JSON.stringify(saved);
    } catch {
      status("Saved week unavailable. Import a backup or create a new week.");
    }
    const draft = drafts.get(monday);
    plan = draft ?? saved ?? initialWeek();
    state = draft ? "draft" : saved ? "saved" : "example";
    updateToday();
    render();
  }
  byId("week-prev").onclick = () => navigate(shiftDate(monday, -7));
  byId("week-next").onclick = () => navigate(shiftDate(monday, 7));
  byId("week-current").onclick = () => navigate(thisMonday());
  repeat.onclick = () => {
    if (!saved) return;
    try {
      // Keep this week even if it originally came from a repeating template.
      saveWeek(saved, monday);
      repeatWeek(repeating ? null : saved, shiftDate(monday, 7));
      repeating = !repeating;
      summarize();
      status(
        repeating
          ? "Starting next week, this schedule fills unplanned weeks. Saved weeks stay in place."
          : "Repeating stops next week. Saved weeks stay in place.",
      );
    } catch {
      status("Could not update the repeating schedule on this device.");
    }
  };
  function render(): void {
    closeCompletionPicker();
    summarize();
    const editing = state !== "saved";
    if (openRecord) renderWeekLog(monday, openRecord);
    suggest(editing ? undefined : plan, monday);
    byId("week-editor").hidden = !editing;
    byId("week-example").hidden = !editing;
    byId("week-edit").hidden = editing;
    byId("week-agenda").hidden = editing;
    if (!editing) {
      showAgenda(
        plan,
        monday,
        today,
        setupDay,
        () => {
          suggest(plan, monday);
          if (openRecord) renderWeekLog(monday, openRecord);
        },
        openRecord,
      );
      return;
    }
    text(
      "week-help",
      saved
        ? "Choose a template to replace the draft. Save to keep it."
        : "Bar height shows minutes. A dash means rest.",
    );
    text("week-cancel", saved ? "Discard changes" : "Reset draft");

    goal.value = plan.goal;
    byId("week-days").replaceChildren(
      ...plan.days.map((day, i) =>
        dayRow(day, shiftDate(monday, i), i === today, (next) => {
          plan.days[i] = next;
          state = "draft";
          summarize();
          status("");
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
    if (current !== thisMonday() || today !== (monday === current ? localDay() : -1))
      navigate(monday === current ? thisMonday() : monday);
    else updateToday();
  }
  function setupDay(ride: PlannedRide): void {
    if (current !== thisMonday() || (today >= 0 && today !== localDay())) refreshDay();
    else setup(ride, monday);
  }
  shortcut.onclick = () => {
    const expectedDate = current;
    const expectedRide = shortcut.dataset.slot;
    const { day, completed } = updateToday();
    if (current !== thisMonday() || (today >= 0 && today !== localDay())) refreshDay();
    if (current !== expectedDate || day?.type !== "ride" || expectedRide !== shortcut.dataset.slot)
      return;
    if (completed && openRecord) {
      openRecord(completed);
      return;
    }
    if (current !== monday) navigate(current);
    setup(day, current);
  };
  byId("week-help").after(exampleCards((week) => edit(week, "")));
  byId("week-edit").onclick = () => {
    if (!saved) return;
    edit(structuredClone(saved), "");
    goal.focus({ preventScroll: true });
    byId("week-panel").scrollIntoView({ block: "start" });
  };
  byId("week-cancel").onclick = () => {
    drafts.delete(monday);
    state = "example";
    navigate(monday);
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
      saveWeek(plan, monday);
    } catch {
      status("Could not save on this device. Export your week to keep it.");
      return;
    }
    drafts.delete(monday);
    state = "saved";
    navigate(monday);
    byId("week-title").focus({ preventScroll: true });
    byId("week-panel").scrollIntoView({ block: "start" });
  };
  byId("week-export").onclick = () =>
    downloadText(JSON.stringify(plan, null, 2), "open-trainer-week.json", "application/json");
  byId("week-import").onclick = () => file.click();
  file.onchange = () => {
    const upload = file.files?.[0];
    file.value = "";
    if (!upload) return;
    const importing = monday;
    void readWeek(upload)
      .then((week) => {
        if (importing === monday) edit(week, "Imported as a draft. Review it before saving.");
      })
      .catch(() =>
        status("Could not import that week. Use a valid seven-day Open Trainer JSON under 32 KB."),
      );
  };
  window.addEventListener("focus", refreshDay);
  onWeekChange(() => {
    if (state !== "draft") {
      navigate(monday);
      return;
    }
    updateToday();
    status(
      "Schedule changed in another tab. Saving replaces that week. Discard to see the latest.",
    );
  });
  navigate(monday);
  return (date = monday === current ? thisMonday() : monday, addition) => {
    navigate(date);
    if (!addition) return;
    const proposal = state === "example" ? newWeek("aerobic-endurance", []) : structuredClone(plan);
    const index = proposal.days.findIndex((d) => d.day === addition.day);
    if (proposal.days[index]?.type !== "rest") {
      status("This day already has a ride. Your plan is unchanged.");
      return;
    }
    proposal.days[index] = addition;
    edit(
      proposal,
      "Added " +
        rideLabel(addition) +
        " to " +
        addition.day.toUpperCase() +
        ". Review the draft and save the week to keep it.",
    );
  };
}
