import type { RideSample } from "./ride";

export const circuitMeters = 1000;
export const rivals = [14, 16, 18, 20, 22];
export const boostSeconds = 10;
export const pickupSpacing = 40;

export function racingLine(meters: number): number {
  return 0.68 * Math.sin((2 * Math.PI * meters) / 200);
}

function pedaling(sample: RideSample): boolean {
  return sample.cadence === null ? (sample.watts ?? 0) > 0 : sample.cadence > 0;
}

export function pocketTolerance(target: number): number {
  return Math.max(5, target * 0.05);
}

export function inPocket(watts: number | null, target: number): boolean {
  return watts !== null && target > 0 && Math.abs(watts - target) <= pocketTolerance(target);
}

// Powered speed bonuses exist on the circuit only. In ERG reward holding
// the requested effort, including gentle recoveries. Free effort is capped.
function speedBonus(sample: RideSample, streak: number): number {
  if (!pedaling(sample) || !sample.watts || sample.watts <= 0 || sample.speed === 0) return 0;
  if (sample.target === 0) return Math.min(0.2, sample.watts / 1000);
  return streak >= boostSeconds && inPocket(sample.watts, sample.target) ? 0.2 : 0;
}

// Replay the same active-time samples after recovery. No separate game save or clock.
export class Circuit {
  streak = 0;
  best = 0;
  bonus = 0;
  #count = 0;
  #previous = 0;
  #estimatedMeters = 0;
  #speedBonusMeters = 0;
  #previousMeters = 0;
  #boost = 0;
  #lastGate = 0;
  #pickups = 0;

  update(samples: readonly RideSample[], distanceKm: number): Race {
    for (const sample of samples.slice(this.#count)) {
      const delta = sample.seconds - this.#previous;
      this.#previous = sample.seconds;
      this.#count++;
      const valid = delta > 0 && delta <= 5;
      const meters = (sample.distanceKm ?? 0) * 1000;
      const measured = Math.max(0, meters - this.#previousMeters);
      this.#previousMeters = meters;
      const estimated =
        valid && sample.speed === null && sample.watts !== null
          ? (Math.min(50, Math.max(0, sample.watts) * 0.15) * delta) / 3.6
          : 0;
      this.#estimatedMeters += estimated;
      this.#boost = valid ? speedBonus(sample, this.streak) : 0;
      this.#speedBonusMeters += (measured + estimated) * this.#boost;
      const gate = Math.floor(
        (meters + this.#estimatedMeters + this.#speedBonusMeters) / pickupSpacing,
      );
      if (valid && gate > this.#lastGate && pedaling(sample)) this.#pickups++;
      this.#lastGate = gate;
      if (!valid || !pedaling(sample) || !inPocket(sample.watts, sample.target)) {
        this.streak = 0;
        continue;
      }
      const before = Math.floor(this.streak / boostSeconds);
      this.streak += delta;
      this.best = Math.max(this.best, this.streak);
      if (Math.floor(this.streak / boostSeconds) > before) this.bonus += 100;
    }
    // Keep the diamond visible until we have sampled the crossing cadence.
    const nextGate = (this.#lastGate + 1) * pickupSpacing;
    const meters = Math.min(
      nextGate - 0.001,
      distanceKm * 1000 + this.#estimatedMeters + this.#speedBonusMeters,
    );
    return {
      meters,
      boostPercent: Math.round(this.#boost * 100),
      estimated: this.#estimatedMeters > 0,
      pickups: this.#pickups,
      points: Math.floor(meters) + this.bonus + this.#pickups * 50,
      streak: Math.floor(this.streak),
      best: Math.floor(this.best),
      lap: Math.floor(meters / circuitMeters) + 1,
    };
  }
}

export interface Race {
  boostPercent: number;
  meters: number;
  estimated: boolean;
  points: number;
  pickups: number;
  streak: number;
  best: number;
  lap: number;
}

export function rivalGap(index: number, elapsed: number, meters: number): number {
  return (index + 1) * 6 + (elapsed * (rivals[index] ?? 0)) / 3.6 - meters;
}

export function position(elapsed: number, meters: number): number {
  return 1 + rivals.filter((_, index) => rivalGap(index, elapsed, meters) > 0).length;
}
