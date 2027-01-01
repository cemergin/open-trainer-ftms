import { analyzeRide } from "../analysis";
import type { RideRecord } from "../ride";
import { rideOutcome } from "../ride-plan";
import { formatTime } from "../workout";
import { byId } from "./dom";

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

export function mountRecap(): (record: RideRecord | undefined) => void {
  let last: RideRecord | undefined;
  const container = byId("ride-recap");
  return (record) => {
    if (record === last) return;
    last = record;
    container.replaceChildren();
    if (!record) return;
    const { targetSeconds, onTargetSeconds, cadenceMean, peakPower } = analyzeRide(record);
    const values = [
      [
        "In the pocket",
        targetSeconds ? `${Math.round((100 * onTargetSeconds) / targetSeconds)}%` : null,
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
