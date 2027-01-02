import type { RideRecord } from "../ride";
import { rideOutcome } from "../ride-plan";
import { trainerLog } from "../services";
import { formatTime } from "../workout";
import { localDate, recordedWeek, shortDate, plannedWeek } from "../week-calendar";
import { byId, text } from "./dom";
import "./workout-log.css";

export function trainingTime(seconds: number): string {
  if (seconds > 0 && seconds < 60) return String(Math.floor(seconds)) + " s";
  const minutes = Math.round(seconds / 60);
  return minutes >= 60
    ? String(Math.floor(minutes / 60)) + "h " + String(minutes % 60) + "m"
    : String(minutes) + " min";
}

function logRow(record: RideRecord, open: (id: string) => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "log-row";
  const name = document.createElement("strong");
  name.textContent = record.name;
  const date = document.createElement("time");
  date.dateTime = record.startedAt;
  date.textContent = shortDate(localDate(new Date(record.startedAt)));
  const note = document.createElement("small");
  const slot = record.plannedSlot;
  const status = slot && plannedWeek(record) ? "Planned " + shortDate(slot.slice(0, 10)) : "";
  note.textContent = [
    status,
    rideOutcome(record),
    record.effortRating ? "Effort " + String(record.effortRating) + "/10" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const metrics = document.createElement("span");
  metrics.textContent = [
    formatTime(Math.floor(record.seconds)),
    record.averagePower === null ? "" : String(record.averagePower) + " W avg",
  ]
    .filter(Boolean)
    .join(" · ");
  const action = document.createElement("span");
  action.textContent = "View ride →";
  button.append(date, name, note, metrics, action);
  button.onclick = () => open(record.startedAt);
  return button;
}

export function renderWeekLog(monday: string, open: (id: string) => void): void {
  const records = trainerLog().filter((r) => recordedWeek(r) === monday);
  const log = byId("week-log");
  log.hidden = !records.length;

  let seconds = 0,
    km = 0;
  for (const r of records) {
    seconds += r.seconds;
    km += r.distanceKm;
  }
  text(
    "log-total",
    [
      String(records.length) + (records.length === 1 ? " ride" : " rides"),
      trainingTime(seconds),
      km.toFixed(1) + " km est.",
    ].join(" · "),
  );
  byId("log-rows").replaceChildren(...records.map((record) => logRow(record, open)));
}

export function openRecording(startedAt: string): void {
  const row = Array.from(byId("ride-history").querySelectorAll("details")).find(
    (entry) => entry.dataset.startedAt === startedAt,
  );
  byId("history", HTMLDetailsElement).open = true;
  if (row) row.open = true;
  const target = row?.querySelector("summary") ?? byId("history-title");
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "center" });
}
