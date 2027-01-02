import { analyzeRide, pocketPercent } from "../analysis";
import { replay } from "../personal-best";
import type { RideRecord } from "../ride";
import { fullRide } from "../services";

// The agenda and history share archive summaries. Cache only the derived text,
// never a second copy of the samples or a second score in storage.
const scores = new WeakMap<RideRecord, Promise<string>>();

async function readScore(record: RideRecord): Promise<string> {
  const ride = await fullRide(record);
  if (!ride.samples.length) return "No score recorded";
  const points = replay(ride).points.toLocaleString("en-US") + " pts";
  const pocket = pocketPercent(analyzeRide(ride));
  return pocket ? points + " · " + pocket + " in pocket" : points;
}

export function rideScore(record: RideRecord): HTMLElement {
  const score = document.createElement("span");
  score.className = "ride-score";
  score.textContent = "Reading score…";
  const result = scores.get(record) ?? readScore(record);
  scores.set(record, result);
  void result.then(
    (value) => {
      score.textContent = value;
    },
    () => {
      scores.delete(record);
      score.textContent = "Score unavailable";
    },
  );
  return score;
}
