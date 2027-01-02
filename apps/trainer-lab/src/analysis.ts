import { inPocket, EffortGrace } from "./effort";
import type { RideRecord } from "./ride";
// Upper bounds are inclusive. The final zone has no ceiling.
export const zoneLimits = [55, 75, 90, 105, 120, 150] as const;

export function powerZone(watts: number, ftp: number): number {
  const index = zoneLimits.findIndex((limit) => watts * 100 <= ftp * limit);
  return index < 0 ? zoneLimits.length : index;
}

export function zoneRange(index: number, ftp: number): string {
  const previous = zoneLimits[index - 1],
    upper = zoneLimits[index];
  const low = previous === undefined ? 0 : Math.floor((ftp * previous) / 100) + 1;
  return upper === undefined ? `${low}+ W` : `${low}–${Math.floor((ftp * upper) / 100)} W`;
}
export interface RideAnalysis {
  measuredSeconds: number;
  targetSeconds: number;
  heldSeconds: number;
  settlingSeconds: number;
  onTargetSeconds: number;
  zones: number[];
  cadenceMean: number | null;
  cadenceDeviation: number | null;
  peakPower: number | null;
  targetError: number | null;
}
export function pocketPercent({ targetSeconds, onTargetSeconds }: RideAnalysis): string | null {
  return targetSeconds
    ? Math.round((100 * onTargetSeconds) / targetSeconds).toString() + "%"
    : null;
}

/** Integrate each sampled interval, excluding gaps rather than treating absent data as zero. */
export function analyzeRide(record: RideRecord, ftp = 200): RideAnalysis {
  if (!Number.isFinite(ftp) || ftp < 25 || ftp > 600)
    throw new Error("Reference FTP must be between 25 and 600 W.");
  const result: RideAnalysis = {
    measuredSeconds: 0,
    targetSeconds: 0,
    heldSeconds: 0,
    settlingSeconds: 0,
    onTargetSeconds: 0,
    zones: [0, 0, 0, 0, 0, 0, 0],
    cadenceMean: null,
    cadenceDeviation: null,
    peakPower: null,
    targetError: null,
  };
  const grace = new EffortGrace();
  let previous = 0,
    cadenceSeconds = 0,
    cadenceSum = 0,
    cadenceSquared = 0,
    errorSum = 0;
  for (const sample of record.samples) {
    const delta = sample.seconds - previous;
    previous = sample.seconds;
    if (delta <= 0 || delta > 5) continue;
    const unscored = grace.unscored(sample);
    const target = sample.plannedTarget ?? sample.target;
    const erg = (record.controlMode ?? "erg") === "erg";
    if (erg && unscored) {
      if (target !== sample.target) result.heldSeconds += delta;
      else result.settlingSeconds += delta;
    }
    if (sample.watts !== null) {
      const watts = Math.max(0, sample.watts);
      result.measuredSeconds += delta;
      result.peakPower = Math.max(result.peakPower ?? 0, watts);
      const zoneIndex = powerZone(watts, ftp);
      result.zones[zoneIndex] = (result.zones[zoneIndex] ?? 0) + delta;
      if (erg && target > 0 && !unscored) {
        result.targetSeconds += delta;
        errorSum += Math.abs(watts - target) * delta;
        if (inPocket(watts, target)) result.onTargetSeconds += delta;
      }
    }
    if (sample.cadence !== null && sample.cadence >= 0) {
      cadenceSeconds += delta;
      cadenceSum += sample.cadence * delta;
      cadenceSquared += sample.cadence ** 2 * delta;
    }
  }
  if (cadenceSeconds > 0) {
    result.cadenceMean = cadenceSum / cadenceSeconds;
    result.cadenceDeviation = Math.sqrt(
      Math.max(0, cadenceSquared / cadenceSeconds - result.cadenceMean ** 2),
    );
  }
  if (result.targetSeconds > 0) result.targetError = errorSum / result.targetSeconds;
  return result;
}
