import { showTestResult } from "./test-result";
import { analyzeRide } from "../analysis";
import type { RideRecord } from "../ride";
import { rideOutcome } from "../ride-plan";
import { formatTime } from "../workout";
import { byId, text } from "./dom";

// Cycling rule of thumb, assuming about 24% mechanical efficiency.
// Only count measured work. Never fill gaps using a workout target.
export function calorieEstimate(kj: number, measured: number | undefined, active: number): string {
  if (!measured || !Number.isFinite(kj) || kj <= 0) return "";
  const amount = kj < 1 ? "<1 kcal" : `≈ ${Math.round(kj)} kcal`;
  return amount + (active - measured > 0.001 ? " (partial)" : "");
}

export function summaryCopy(
  record: Pick<
    RideRecord,
    | "name"
    | "simulator"
    | "completed"
    | "seconds"
    | "workoutElapsed"
    | "openEnded"
    | "distanceKm"
    | "averagePower"
  >,
  ended: boolean,
  saved: boolean,
): { title: string; detail: string } {
  const outcome = rideOutcome(record);
  let title = "Ride summary";
  if (!ended && saved) title = "Your last saved ride";
  else if (record.simulator) title = "Demo results";
  else if (record.completed) title = outcome;
  const facts = [
    record.name,
    formatTime(Math.floor(record.seconds)),
    String(record.averagePower ?? "—") + " W average",
    record.distanceKm.toFixed(2) + " km",
  ];
  if (record.simulator && title !== "Demo results") facts.unshift("Simulator");
  if (title !== outcome) facts.push(outcome);
  return { title, detail: facts.join(" · ") };
}

function cheer(record: RideRecord): string {
  if (record.simulator) return record.completed ? "You’re ready to roll!" : "Good spin!";
  if (record.openEnded) return "Nice ride!";
  if (!record.completed) return "Every minute counts.";
  if (rideOutcome(record) === "Finished with skips") return "Way to show up!";
  return "You did it!";
}

// Keep the animation local to the artwork. A save or rating update should
// never restart the celebration or take focus back from a rider.
export function mountFinish(): (record: RideRecord | undefined) => void {
  const card = byId("summary");
  const photo = byId("finish-photo");
  const heading = byId("finish-cheer");
  let shown: string | undefined;
  return (record) => {
    if (record?.startedAt === shown) return;
    shown = record?.startedAt;
    card.classList.toggle("celebrate", !!record);
    heading.hidden = photo.hidden = !record;
    if (!record) return;
    heading.textContent = cheer(record);
    byId("summary-title").focus({ preventScroll: true });
    const confetti = byId("finish-confetti");
    confetti.replaceChildren();
    if (
      typeof window.matchMedia !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    for (let i = 0; i < 36; i++) {
      const piece = document.createElement("i");
      piece.style.left = String((i * 37) % 100) + "%";
      piece.style.animationDelay = String((i * 151) % 880) + "ms";
      confetti.append(piece);
    }
  };
}

export function addEffortChoices(field: HTMLSelectElement): void {
  for (let i = 1; i <= 10; i++) {
    const label = i === 1 ? "1 · Very easy" : i === 10 ? "10 · Maximal" : String(i);
    field.add(new Option(label, String(i)));
  }
}

export function mountEffortRating(
  save: (record: RideRecord, rating: number | undefined) => Promise<boolean>,
): (record: RideRecord | undefined, available: boolean) => void {
  const field = byId("effort-value", HTMLSelectElement);
  let current: RideRecord | undefined;
  let pending: string | undefined;
  addEffortChoices(field);
  field.onchange = () => {
    const ride = current;
    if (!ride) return;
    if (pending !== undefined) {
      field.value = pending;
      return;
    }
    const value = field.value;
    pending = value;
    field.setAttribute("aria-busy", "true");
    text("effort-saved", "Saving…");
    void save(ride, value ? Number(value) : undefined).then((ok) => {
      pending = undefined;
      field.removeAttribute("aria-busy");
      if (ride.startedAt !== current?.startedAt) return;
      if (!ok) field.value = String(ride.effortRating ?? "");
      text("effort-saved", ok ? (value ? "Saved" : "Cleared") : "Couldn’t save effort");
    });
  };
  return (record, available) => {
    byId("effort-rating").hidden = !record;
    field.disabled = !available;
    if (
      record?.startedAt !== current?.startedAt ||
      (pending === undefined && record?.effortRating !== current?.effortRating)
    ) {
      field.value = String(record?.effortRating ?? "");
      text("effort-saved", "");
    }
    current = record;
  };
}

export function mountRecap(): (record: RideRecord | undefined) => void {
  let last: RideRecord | undefined;
  const container = byId("ride-recap");
  return (record) => {
    if (record === last) return;
    last = record;
    showTestResult("ftp-result", record);
    container.replaceChildren();
    text("score-coverage", "");
    if (!record) return;
    const { targetSeconds, onTargetSeconds, cadenceMean, peakPower, heldSeconds, settlingSeconds } =
      analyzeRide(record);
    const erg = (record.controlMode ?? "erg") === "erg";
    if (erg)
      text(
        "score-coverage",
        [
          formatTime(Math.round(targetSeconds)) + " scored",
          heldSeconds ? formatTime(Math.round(heldSeconds)) + " held or building" : "",
          settlingSeconds ? formatTime(Math.round(settlingSeconds)) + " settling" : "",
        ]
          .filter(Boolean)
          .join(" · "),
      );
    const values = [
      [
        "In the pocket",
        targetSeconds
          ? `${Math.round((100 * onTargetSeconds) / targetSeconds)}%`
          : erg
            ? "—"
            : null,
      ],
      ["Peak power", peakPower === null ? null : `${Math.round(peakPower)} W`],
      ["Avg cadence", cadenceMean === null ? null : `${Math.round(cadenceMean)} rpm`],
      ["Work", `${record.workKj.toFixed(1)} kJ`],
      [
        record.simulator ? "Demo estimate" : "Estimated energy",
        calorieEstimate(record.workKj, record.measuredSeconds, record.seconds),
      ],
    ];
    for (const [name, value] of values) {
      if (!value) continue;
      const block = document.createElement("div");
      const label = document.createElement("span");
      label.className = "metric-label";
      label.textContent = name ?? "";
      const figure = document.createElement("strong");
      figure.textContent = value;
      block.append(label, figure);
      container.append(block);
    }
  };
}
