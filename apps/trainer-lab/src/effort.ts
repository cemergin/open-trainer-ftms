import type { RideSample } from "./ride";
import { validWorkoutPower } from "./workout-profile";

export const ergStates = [
  "building",
  "low-cadence",
  "missing-signal",
  "eased",
  "settling",
] as const;
export type ErgState = (typeof ergStates)[number];

export function validEffort(
  sample: { plannedTarget?: unknown; ergState?: unknown } | Record<string, unknown>,
): boolean {
  return (
    (sample.plannedTarget === undefined
      ? sample.ergState === undefined
      : validWorkoutPower(sample.plannedTarget)) &&
    (sample.ergState === undefined || ergStates.some((s) => s === sample.ergState))
  );
}

export function pocketTolerance(target: number): number {
  return Math.max(8, target * 0.05);
}

export function inPocket(watts: number | null, target: number): boolean {
  return watts !== null && target > 0 && Math.abs(watts - target) <= pocketTolerance(target);
}

// Use active ride time so pauses and replay never spend the settling period.
export class EffortGrace {
  #previous = 0;
  #until = 0;

  // Legacy rides carry only the acknowledged target. New recordings store
  // the live controller state, including the exact grace window.
  unscored(sample: RideSample): boolean {
    const settling = this.update(sample.seconds, sample.plannedTarget ?? sample.target);
    return sample.plannedTarget === undefined
      ? settling
      : sample.ergState !== undefined || sample.plannedTarget !== sample.target;
  }

  update(seconds: number, target: number): boolean {
    if (target <= 0) this.#until = 0;
    else if (this.#previous > 0 && Math.abs(target - this.#previous) > this.#previous * 0.1)
      this.#until = seconds + 5;
    this.#previous = target;
    return seconds < this.#until;
  }
}
