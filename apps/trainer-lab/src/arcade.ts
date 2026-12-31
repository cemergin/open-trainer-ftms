import { EffortGrace, inPocket } from "./effort";
import type { RideControlMode } from "./ride-control";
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

// At 100 W the rider covers six metres per second. A cube root keeps
// additional power useful without multiplying speed by the same amount.
function ergSpeed(sample: RideSample): number | null {
  if (sample.cadence !== null && sample.cadence <= 0) return 0;
  if (sample.watts === null) return sample.speed;
  return Math.min(50, 21.6 * Math.cbrt(Math.max(0, sample.watts) / 100));
}

// Replay the same active-time samples after recovery. No separate game save or clock.
export class Circuit {
  streak = 0;
  best = 0;
  bonus = 0;
  readonly #grace = new EffortGrace();
  #count = 0;
  #previous = 0;
  #meters = 0;
  #estimated = false;
  #previousMeters = 0;
  #boost = 0;
  #speed: number | null = null;
  #lastGate = 0;
  #pickups = 0;

  update(
    samples: readonly RideSample[],
    distanceKm: number,
    mode?: RideControlMode,
    elapsed?: number,
  ): Race {
    const erg = mode === undefined ? (samples.at(-1)?.target ?? 0) > 0 : mode === "erg";
    for (const sample of samples.slice(this.#count)) {
      const delta = sample.seconds - this.#previous;
      this.#previous = sample.seconds;
      this.#count++;
      const valid = delta > 0 && delta <= 5;
      if (erg) this.#advanceErg(sample, valid ? delta : 0);
      else this.#advanceFree(sample, valid ? delta : 0);
      const gate = Math.floor(this.#meters / pickupSpacing);
      if (valid && gate > this.#lastGate && pedaling(sample)) this.#pickups++;
      this.#lastGate = gate;
    }
    // Advance between samples using the same speed as replay. Keep the diamond
    // visible until we have sampled the crossing cadence.
    const nextGate = (this.#lastGate + 1) * pickupSpacing;
    const trailingSeconds = Math.max(0, Math.min(1, (elapsed ?? this.#previous) - this.#previous));
    const pending = erg
      ? ((this.#speed ?? 0) / 3.6) * trailingSeconds
      : Math.max(0, distanceKm * 1000 - this.#previousMeters);
    const meters = Math.min(nextGate - 0.001, this.#meters + pending);
    return {
      meters,
      gameSpeedKph: this.#speed,
      boostPercent: Math.round(this.#boost * 100),
      estimated: this.#estimated,
      pickups: this.#pickups,
      points: Math.floor(meters) + this.bonus + this.#pickups * 50,
      streak: Math.floor(this.streak),
      best: Math.floor(this.best),
      lap: Math.floor(meters / circuitMeters) + 1,
    };
  }

  #advanceErg(sample: RideSample, delta: number): void {
    const settling = this.#grace.update(sample.seconds, sample.target);
    const powered = delta > 0 && pedaling(sample) && (sample.watts ?? 0) > 0;
    const onTarget = powered && inPocket(sample.watts, sample.target);
    // Each reading supplies speed until the next sample. Only the first reading
    // also covers the fraction of a second between Start and that reading.
    const speed = ergSpeed(sample);
    const previousSpeed = this.#count === 1 ? speed : this.#speed;
    this.#meters += (Math.max(0, previousSpeed ?? 0) / 3.6) * delta;
    if (speed !== null && speed > 0 && sample.watts !== null) this.#estimated = true;
    if (onTarget) {
      const before = Math.floor(this.streak / boostSeconds);
      this.streak += delta;
      this.best = Math.max(this.best, this.streak);
      if (Math.floor(this.streak / boostSeconds) > before) this.bonus += 100;
    } else if (!powered || !settling) this.streak = 0;
    this.#boost = onTarget && this.streak >= boostSeconds ? 0.2 : 0;
    this.#speed = speed === null ? null : Math.max(0, speed) * (1 + this.#boost);
  }

  #advanceFree(sample: RideSample, delta: number): void {
    const meters = (sample.distanceKm ?? 0) * 1000;
    const measured = Math.max(0, meters - this.#previousMeters);
    this.#previousMeters = meters;
    const watts = Math.max(0, sample.watts ?? 0);
    const fallback = sample.watts === null ? null : Math.min(50, watts * 0.15);
    const speed = sample.speed ?? fallback;
    const estimated = sample.speed === null ? ((fallback ?? 0) * delta) / 3.6 : 0;
    if (estimated > 0) this.#estimated = true;
    this.#boost =
      delta > 0 && pedaling(sample) && sample.speed !== 0 ? Math.min(0.2, watts / 1000) : 0;
    this.#speed = speed === null ? null : Math.max(0, speed) * (1 + this.#boost);
    this.#meters += (measured + estimated) * (1 + this.#boost);
  }
}

export interface Race {
  gameSpeedKph: number | null;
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
