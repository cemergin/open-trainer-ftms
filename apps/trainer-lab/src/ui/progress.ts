import { medals } from "../personal-best";
import { Progress, efforts } from "../progress";
import { fullRide, listRides, loadCheckpoint } from "../services";
import { shortDate } from "../week-calendar";
import { byId, text } from "./dom";
import "./progress.css";

function time(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return minutes >= 60
    ? String(Math.floor(minutes / 60)) + "h " + String(minutes % 60) + "m"
    : String(minutes) + " min";
}

function draw(data: Progress): void {
  const peak = Math.max(1, ...data.weeks.map((w) => w.seconds));
  const peakWatts = Math.max(1, ...data.weeks.map((w) => w.best));
  text(
    "progress-totals",
    data.count
      ? String(data.count) +
          (data.count === 1 ? " ride" : " rides") +
          " · " +
          time(data.seconds) +
          " · " +
          data.distance.toFixed(1) +
          " km est."
      : "Finish a trainer ride to start tracking your progress.",
  );
  const power = byId("progress-metric", HTMLSelectElement).value === "power";
  byId("progress-bars").replaceChildren(
    ...data.weeks.map((w) => {
      const column = document.createElement("div");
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
        "Week of " + shortDate(w.monday) + " · " + String(w.count) + " rides · " + time(w.seconds);
      column.append(value, bar, date);
      return column;
    }),
  );
  byId("badges").replaceChildren(
    ...medals.map((medal) => {
      const date = data.awards.get(medal.name);
      const card = document.createElement("div");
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
      const card = document.createElement("div");
      const label = document.createElement("small");
      label.textContent =
        duration < 60 ? String(duration) + " SEC" : String(duration / 60) + " MIN";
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

export function mountProgress(): void {
  let generation = 0;
  const dialog = byId("progress", HTMLDialogElement);
  async function show(): Promise<void> {
    const id = ++generation;
    const progress = new Progress();
    const checkpoint = loadCheckpoint()?.record.startedAt;
    const records = listRides().filter((r) => !r.simulator && r.startedAt !== checkpoint);
    draw(progress);
    byId("progress-metric").onchange = () => draw(progress);
    dialog.showModal();
    text("progress-status", "Reading saved rides…");
    try {
      for (const record of records) {
        if (id !== generation || !dialog.open) return;
        progress.add(await fullRide(record));
      }
      if (id !== generation || !dialog.open) return;
      draw(progress);
      text(
        "progress-status",
        "Local trainer rides only. Best power uses continuous readings from a single source. Pauses and missing power break an effort.",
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
