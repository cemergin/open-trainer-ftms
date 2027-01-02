import { medals } from "../personal-best";
import { Progress, efforts } from "../progress";
import { fullRide, trainerLog } from "../services";
import { shortDate } from "../week-calendar";
import { byId, text } from "./dom";
import { trainingTime } from "./workout-log";
import "./progress.css";

interface Links {
  ride: (id: string) => void;
  week: (monday: string) => void;
}
function tile(label: string, action?: () => void): HTMLElement {
  if (!action) return document.createElement("div");
  const button = document.createElement("button");
  button.type = "button";
  button.title = label;
  button.onclick = action;
  return button;
}
function draw(data: Progress, links?: Links): void {
  byId("progress-data").hidden = !data.count;
  text(
    "progress-totals",
    data.count
      ? "All time · " +
          String(data.count) +
          (data.count === 1 ? " ride" : " rides") +
          " · " +
          trainingTime(data.seconds) +
          " · " +
          data.distance.toFixed(1) +
          " km est."
      : "Your first trainer ride starts your log.",
  );
  const peak = Math.max(1, ...data.weeks.map((w) => w.seconds));
  const peakWatts = Math.max(1, ...data.weeks.map((w) => w.best));
  const power = byId("progress-metric", HTMLSelectElement).value === "power";
  byId("progress-bars").replaceChildren(
    ...data.weeks.map((w) => {
      const column = tile(
        "Open week of " + shortDate(w.monday),
        links && w.count ? () => links.week(w.monday) : undefined,
      );
      const value = document.createElement("strong");
      value.textContent = power
        ? w.best
          ? String(w.best) + " W"
          : "–"
        : w.seconds
          ? String(Math.round(w.seconds / 60))
          : "–";
      const bar = document.createElement("span");
      bar.style.height = String((power ? w.best / peakWatts : w.seconds / peak) * 75) + "%";
      const date = document.createElement("small");
      date.textContent = shortDate(w.monday);
      column.title =
        "Week of " +
        shortDate(w.monday) +
        " · " +
        String(w.count) +
        (w.count === 1 ? " ride · " : " rides · ") +
        trainingTime(w.seconds);
      if (column instanceof HTMLButtonElement)
        column.setAttribute(
          "aria-label",
          [value.textContent, date.textContent, "· Open week ·", column.title].join(" "),
        );
      column.append(value, bar, date);
      return column;
    }),
  );
  byId("badges").replaceChildren(
    ...medals.map((medal) => {
      const award = data.awards.get(medal.name);
      const date = award?.date;
      const card = tile(
        "View ride · " + medal.name + " · " + (award?.name ?? "") + " · " + (date ?? ""),
        award && links ? () => links.ride(award.startedAt) : undefined,
      );
      const label = document.createElement("small");
      label.textContent = date ? "✓ " + shortDate(date) + ", " + date.slice(0, 4) : "LOCKED";
      const name = document.createElement("strong");
      name.textContent = medal.name;
      const detail = document.createElement("span");
      detail.textContent = medal.detail;
      card.classList.toggle("earned", !!date);
      card.append(label, name, detail);
      return card;
    }),
  );
  byId("power-records").replaceChildren(
    ...efforts.map((duration) => {
      const item = data.bests.get(duration);
      const label = document.createElement("small");
      label.textContent =
        duration < 60 ? String(duration) + " SEC" : String(duration / 60) + " MIN";
      const card = tile(
        "View ride · " + (item?.name ?? "") + " · " + (item?.date ?? ""),
        item && links ? () => links.ride(item.startedAt) : undefined,
      );
      const power = document.createElement("strong");
      power.textContent = item ? String(item.watts) + " W" : "—";
      const detail = document.createElement("span");
      detail.textContent = item
        ? shortDate(item.date) + ", " + item.date.slice(0, 4) + " · " + item.name
        : "No effort yet";
      card.append(label, power, detail);
      return card;
    }),
  );
}

export function mountProgress(navigate?: Links): void {
  let generation = 0;
  const dialog = byId("progress", HTMLDialogElement);
  const links = navigate
    ? {
        ride: (id: string) => {
          dialog.close();
          navigate.ride(id);
        },
        week: (monday: string) => {
          dialog.close();
          navigate.week(monday);
        },
      }
    : undefined;
  async function show(): Promise<void> {
    const id = ++generation;
    const progress = new Progress();
    const records = trainerLog();
    byId("progress-data").hidden = true;
    byId("badges").replaceChildren();
    text("progress-totals", "");
    byId("progress-metric").onchange = null;
    dialog.showModal();
    text("progress-status", "Reading saved rides…");
    try {
      for (const record of records) {
        if (id !== generation || !dialog.open) return;
        progress.add(await fullRide(record));
      }
      if (id !== generation || !dialog.open) return;
      draw(progress, links);
      byId("progress-metric").onchange = () => draw(progress, links);
      text(
        "progress-status",
        progress.count
          ? "Choose a week for its log, or a record or badge for the ride. Power records require continuous data from one source."
          : "Ride with a trainer to see weekly totals and power records here. Demo rides stay in Past rides.",
      );
    } catch {
      if (id === generation)
        text(
          "progress-status",
          "Could not read all rides. Close and reopen after refreshing your history.",
        );
    }
  }
  for (const id of ["progress-week", "progress-history"]) byId(id).onclick = () => void show();
}
