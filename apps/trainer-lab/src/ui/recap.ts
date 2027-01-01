import { analyzeRide } from "../analysis";
import type { RideRecord } from "../ride";
import { rideOutcome } from "../ride-plan";
import { formatTime } from "../workout";
import { byId } from "./dom";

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
