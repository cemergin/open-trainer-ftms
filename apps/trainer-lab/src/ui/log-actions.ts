import type { RideRecord } from "../ride";
import { days, type PlannedRide } from "../training-week";
import { loadWeek, pinRide, trainerLog } from "../services";
import {
  availableSlots,
  localDate,
  localDay,
  mondayOf,
  plannedWeek,
  recordedWeek,
  repeatableDay,
  shiftDate,
  shortDate,
  slotKey,
} from "../week-calendar";
import { rideScore } from "./ride-score";
import { addEffortChoices } from "./recap";
import { byId, text } from "./dom";

export interface LogActions {
  openWeek: (monday: string, addition?: PlannedRide) => void;
  rate: (ride: RideRecord, effort: number | undefined) => Promise<boolean>;
  changed: () => void;
  pending: string | undefined;
}

function schedule(record: RideRecord, actions: LogActions): void {
  const dialog = byId("schedule-ride", HTMLDialogElement);
  const date = byId("schedule-date", HTMLInputElement);
  const add = byId("schedule-draft", HTMLButtonElement);
  text("schedule-workout", record.name + " · " + String((record.plan?.seconds ?? 0) / 60) + " min");
  date.min = localDate();
  date.value = shiftDate(date.min, 1);
  function preview(): void {
    add.disabled = true;
    if (!date.value || !date.validity.valid || date.value.length !== 10) {
      text("schedule-status", "Choose today or a future date.");
      return;
    }
    try {
      const week = loadWeek(mondayOf(date.value));
      const occupied = week?.days[localDay(new Date(date.value + "T12:00:00"))]?.type === "ride";
      add.disabled = occupied;
      text(
        "schedule-status",
        occupied
          ? "This day is already scheduled. Choose another date."
          : "Review in Weekly plan, then save to keep the change.",
      );
    } catch {
      text("schedule-status", "Could not read the calendar. Check browser storage.");
    }
  }
  date.oninput = preview;
  add.onclick = () => {
    preview();
    if (add.disabled || !record.plan) return;
    const monday = mondayOf(date.value);
    const day = days[localDay(new Date(date.value + "T12:00:00"))];
    const addition = day && repeatableDay(record.plan, day);
    if (!addition) return;
    dialog.close();
    actions.openWeek(monday, addition);
  };
  preview();
  dialog.showModal();
}

function link(label: string, action: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.className = "text-button";
  button.onclick = action;
  return button;
}

function pinOptions(
  group: HTMLElement,
  record: RideRecord,
  records: RideRecord[],
  actions: LogActions,
  status: HTMLElement,
): void {
  const monday = recordedWeek(record);
  async function update(slot?: string): Promise<void> {
    if (group.ariaBusy === "true") return;
    group.ariaBusy = "true";
    try {
      if (
        slot &&
        !availableSlots(record, monday, loadWeek(monday), trainerLog()).some(
          (d) => slotKey(monday, d) === slot,
        )
      ) {
        status.textContent = "The plan changed. Reopen the ride to see the latest dates.";
        return;
      }
      if (await pinRide(record.startedAt, slot)) actions.changed();
      else status.textContent = "Could not update this ride. Refresh your history and try again.";
    } catch {
      status.textContent = "Calendar unavailable.";
    } finally {
      group.ariaBusy = "false";
    }
  }
  if (record.plannedSlot) {
    if (record.completed) group.append(link("Undo completion", () => void update()));
    return;
  }
  try {
    for (const day of availableSlots(record, monday, loadWeek(monday), records)) {
      const slot = slotKey(monday, day);
      group.append(
        link(
          "Mark complete · " + day.day.toUpperCase() + " " + shortDate(slot.slice(0, 10)),
          () => void update(slot),
        ),
      );
    }
  } catch {
    status.textContent = "Calendar unavailable.";
  }
}

export function logActions(
  record: RideRecord,
  records: RideRecord[],
  actions: LogActions,
): HTMLElement {
  const group = document.createElement("div");
  group.className = "history-links";
  if (record.completed && !record.simulator) group.append(rideScore(record));
  const status = document.createElement("small");
  status.setAttribute("role", "status");
  const select = document.createElement("select");
  const label = document.createElement("label");
  select.add(new Option("Unrated", ""));
  addEffortChoices(select);
  const original = String(record.effortRating ?? "");
  select.value = original;
  select.onchange = async () => {
    if (group.ariaBusy === "true") {
      select.value = original;
      return;
    }
    group.ariaBusy = "true";
    const ok = await actions.rate(record, select.value ? Number(select.value) : undefined);
    group.ariaBusy = "false";
    if (!ok) {
      select.value = original;
      status.textContent = "Could not save effort.";
    }
  };
  label.append("Effort", select);
  group.append(label);
  if (!record.simulator) {
    const planned = plannedWeek(record);
    const actual = recordedWeek(record);
    group.append(
      link(planned ? "View planned week" : "View week", () => actions.openWeek(planned ?? actual)),
    );
    if (planned && planned !== actual)
      group.append(link("View ride week", () => actions.openWeek(actual)));
    pinOptions(group, record, records, actions, status);
  }
  if (record.plan && repeatableDay(record.plan, "mon"))
    group.append(link("Schedule again", () => schedule(record, actions)));
  group.append(status);
  return group;
}
