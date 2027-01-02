import { logActions, type LogActions } from "./log-actions";
import type { RideRecord } from "../ride";
import { rideOutcome } from "../ride-plan";
import { formatTime } from "../workout";

function rideDetails(record: RideRecord): HTMLElement {
  const stats = document.createElement("span");
  stats.textContent = [
    record.controlMode?.toUpperCase(),
    record.plannedSlot ? "Planned for " + record.plannedSlot.slice(0, 10) : null,
    record.routeId,
    record.ftpAtStart ? `FTP at start ${record.ftpAtStart} W` : null,
    record.effortRating ? `Effort ${record.effortRating}/10` : null,
    record.intensity !== undefined && record.controlMode === "erg"
      ? `${record.intensity}% intensity`
      : null,
    record.workKj.toFixed(1) + " kJ",
  ]
    .filter(Boolean)
    .join(" · ");
  return stats;
}

export function renderRideHistory(
  container: HTMLElement,
  records: RideRecord[],
  download: (record: RideRecord) => void,
  actions?: {
    analyze: (record: RideRecord) => void;
    exportFit: (record: RideRecord) => void;
    remove: (record: RideRecord) => void;
  },
  rideAgain?: (record: RideRecord) => void,
  log?: LogActions,
): void {
  const focused = document.activeElement?.closest<HTMLElement>(".history-row")?.dataset.startedAt;
  const restoreEffort = document.activeElement?.matches(".history-links select");
  const expanded = new Set(
    Array.from(
      container.querySelectorAll<HTMLDetailsElement>("details[open]"),
      (row) => row.dataset.startedAt,
    ),
  );
  container.replaceChildren();
  if (!records.length) {
    const empty = document.createElement("p");
    empty.className = "history-note";
    empty.textContent = "Finished rides and saved partial rides appear here on this device.";
    container.append(empty);
    return;
  }
  for (const record of records) {
    const row = document.createElement("details");
    row.dataset.startedAt = record.startedAt;
    row.open = expanded.has(record.startedAt);
    const summary = document.createElement("summary");
    row.className = "history-row";
    const name = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = `${record.simulator ? "Demo · " : ""}${record.name}`;
    const date = document.createElement("small");
    date.textContent = new Date(record.startedAt).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
    name.append(title, date);
    const duration = document.createElement("span");
    duration.className = "history-metric";
    duration.textContent = formatTime(Math.floor(record.seconds));
    const status = document.createElement("small");
    status.textContent = rideOutcome(record);
    duration.append(status);
    const power = document.createElement("span");
    power.className = "history-metric";
    power.textContent = `${record.averagePower ?? "—"} W avg`;
    const distance = document.createElement("small");
    distance.textContent = `${record.distanceKm.toFixed(2)} km`;
    power.append(distance);
    const button = document.createElement("button");
    button.className = "button subtle";
    button.textContent = "CSV ↓";
    button.setAttribute("aria-label", `CSV ↓ · Download ${record.name} from ${date.textContent}`);
    button.addEventListener("click", () => download(record));
    const buttons = document.createElement("div");
    buttons.className = "history-actions";
    if (rideAgain && record.plan && !(record.simulator && record.name === "Guided demo")) {
      const repeat = document.createElement("button");
      repeat.className = "button subtle";
      repeat.textContent = "Ride again";
      repeat.title = "Load this workout at its original intensity";
      repeat.onclick = () => rideAgain(record);
      buttons.append(repeat);
    }
    buttons.append(button);
    if (actions) {
      for (const [label, action] of [
        ["Analyze", actions.analyze],
        ["FIT ↓", actions.exportFit],
      ] as const) {
        const control = document.createElement("button");
        control.className = "button subtle";
        control.textContent = label;
        control.addEventListener("click", () => action(record));
        buttons.append(control);
      }
      const remove = document.createElement("button");
      remove.className = "button subtle";
      remove.textContent = "Delete";
      let confirmUntil = 0;
      remove.addEventListener("click", () => {
        if (Date.now() < confirmUntil) actions.remove(record);
        else {
          confirmUntil = Date.now() + 5000;
          remove.textContent = "Confirm delete";
          setTimeout(() => {
            remove.textContent = "Delete";
          }, 5000);
        }
      });
      row.addEventListener("toggle", () => {
        if (!row.open) {
          confirmUntil = 0;
          remove.textContent = "Delete";
        }
      });
      buttons.append(remove);
    }
    summary.append(name, duration, power);
    const detail = document.createElement("div");
    detail.className = "history-detail";
    detail.append(rideDetails(record), buttons);
    if (log && record.startedAt !== log.pending) {
      const populate = (): void => {
        const links = detail.querySelector(".history-links");
        if (!row.open) links?.remove();
        else if (!links) detail.append(logActions(record, records, log));
      };
      if (row.open) populate();
      row.addEventListener("toggle", populate);
    }
    row.append(summary, detail);
    container.append(row);
    if (focused === record.startedAt)
      row
        .querySelector<HTMLElement>(restoreEffort ? ".history-links select" : "summary")
        ?.focus({ preventScroll: true });
  }
}
