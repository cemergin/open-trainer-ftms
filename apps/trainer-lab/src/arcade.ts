import { EffortGrace, inPocket } from "./effort";
import type { RideControlMode } from "./ride-control";
import type { RideSample } from "./ride";

export const circuitMeters = 1000;
export const rivals = [14, 16, 18, 20, 22];
export const boostSeconds = 10;
export const lapGoalSeconds = 60;
const targetKph = 21.6;
const cadenceTolerance = 5;

export function racingLine(meters: number): number {
  return 0.68 * Math.sin((2 * Math.PI * meters) / 200);
}

function pedaling(sample: RideSample): boolean {
  return sample.cadence === null ? (sample.watts ?? 0) > 0 : sample.cadence > 0;
}

// Equal relative efforts race together, even during recovery blocks.
// Going over the prescribed watts never buys extra game speed.
function ergSpeed(sample: RideSample): number | null {
  if (sample.cadence !== null && sample.cadence <= 0) return 0;
  if (sample.watts === null)
    return sample.speed === null ? null : Math.min(targetKph, sample.speed);
  const target = sample.plannedTarget ?? sample.target;
  if (target <= 0) return 0;
  return targetKph * Math.cbrt(Math.min(1, Math.max(0, sample.watts) / target));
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
  #unboostedMeters = 0;
  #cadenceAnchor: number | null = null;
  #rhythm = 0;
  #rhythmBonus = 0;
  #boost = 0;
  #goalSeconds = 0;
  #goals = 0;
  #speed: number | null = null;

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
      const previousLap = Math.floor(this.#meters / circuitMeters);
      const valid = delta > 0 && delta <= 5;
      if (erg) this.#advanceErg(sample, valid ? delta : 0);
      else this.#advanceFree(sample, valid ? delta : 0);
      if (Math.floor(this.#meters / circuitMeters) > previousLap) this.#goalSeconds = 0;
    }
    // Use the last measured speed between samples, without clipping at scenery.
    const trailingSeconds = Math.max(0, Math.min(1, (elapsed ?? this.#previous) - this.#previous));
    const pending = erg
      ? ((this.#speed ?? 0) / 3.6) * trailingSeconds
      : Math.max(0, distanceKm * 1000 - this.#previousMeters);
    const projected = erg ? pending : pending * (1 + this.#boost);
    const meters = this.#meters + projected;
    // Scale the pack to unboosted distance outside ERG. A slow climb and a
    // fast descent offer the same race for a rider keeping a steady rhythm.
    const rivalSeconds = erg
      ? this.#previous + trailingSeconds
      : ((this.#unboostedMeters + pending) * 3.6) / targetKph;
    return {
      meters,
      rivalSeconds,
      rhythmBonus: this.#rhythmBonus,
      gameSpeedKph: this.#speed,
      boostPercent: Math.round(this.#boost * 100),
      estimated: this.#estimated,
      points: Math.floor(meters) + this.bonus,
      streak: Math.floor(this.streak),
      lapSeconds:
        Math.floor(meters / circuitMeters) > Math.floor(this.#meters / circuitMeters)
          ? 0
          : Math.floor(this.#goalSeconds),
      goals: this.#goals,
      best: Math.floor(this.best),
      lap: Math.floor(meters / circuitMeters) + 1,
    };
  }

  #advanceErg(sample: RideSample, delta: number): void {
    const settling = this.#grace.unscored(sample);
    const powered = delta > 0 && pedaling(sample) && (sample.watts ?? 0) > 0;
    const onTarget =
      !settling && powered && inPocket(sample.watts, sample.plannedTarget ?? sample.target);
    // Each reading supplies speed until the next sample. Only the first reading
    // also covers the fraction of a second between Start and that reading.
    const speed = ergSpeed(sample);
    const previousSpeed = this.#count === 1 ? speed : this.#speed;
    this.#meters += (Math.max(0, previousSpeed ?? 0) / 3.6) * delta;
    if (speed !== null && speed > 0 && sample.watts !== null) this.#estimated = true;
    const previous = this.#rhythm;
    this.#trackRhythm(sample.cadence, onTarget && sample.cadence !== null ? delta : 0);
    if (Math.floor(this.#rhythm / boostSeconds) > Math.floor(previous / boostSeconds)) {
      this.#rhythmBonus += 25;
      this.bonus += 25;
    }
    const streak = onTarget ? this.streak + delta : powered && settling ? this.streak : 0;
    this.#score(streak, speed, onTarget ? delta : 0);
  }

  // Keep the first cadence as a reference. Comparing adjacent readings would
  // reward an unbroken acceleration as a steady cadence. A change of sensor
  // availability starts a fresh run, including power-only fallback in free modes.
  #trackRhythm(cadence: number | null, delta: number): void {
    const steady =
      cadence === null || this.#cadenceAnchor === null
        ? cadence === this.#cadenceAnchor
        : Math.abs(cadence - this.#cadenceAnchor) <= cadenceTolerance;
    if (!steady || !delta || !this.#rhythm) {
      this.#cadenceAnchor = cadence;
      this.#rhythm = 0;
    }
    this.#rhythm += delta;
  }

  #score(streak: number, speed: number | null, earned: number, powered = earned > 0): void {
    if (this.#goalSeconds < lapGoalSeconds) {
      this.#goalSeconds = Math.min(lapGoalSeconds, this.#goalSeconds + earned);
      if (this.#goalSeconds >= lapGoalSeconds) this.#goals++;
    }
    if (Math.floor(streak / boostSeconds) > Math.floor(this.streak / boostSeconds))
      this.bonus += 100;
    this.streak = streak;
    this.best = Math.max(this.best, streak);
    this.#boost = powered && streak >= boostSeconds ? 0.2 : 0;
    this.#speed = speed === null ? null : Math.max(0, speed) * (1 + this.#boost);
  }

  #advanceFree(sample: RideSample, delta: number): void {
    const meters = (sample.distanceKm ?? 0) * 1000;
    const measured = Math.max(0, meters - this.#previousMeters);
    this.#previousMeters = meters;
    let speed = sample.speed;
    if (speed === null && sample.watts !== null)
      speed = pedaling(sample) ? Math.min(50, Math.max(0, sample.watts) * 0.15) : 0;
    const estimated = sample.speed === null ? ((speed ?? 0) * delta) / 3.6 : 0;
    if (estimated > 0) this.#estimated = true;
    const moving = delta > 0 && pedaling(sample) && (speed ?? 0) > 0;
    const priorBoost = this.#boost;
    this.#trackRhythm(sample.cadence, moving ? delta : 0);
    this.#score(this.#rhythm, speed, moving && this.#rhythm >= boostSeconds ? delta : 0, moving);
    this.#unboostedMeters += measured + estimated;
    // Award boost earned on the preceding sample over the completed segment,
    // matching the distance interpolated between samples.
    this.#meters += (measured + estimated) * (1 + priorBoost);
  }
}

export interface Race {
  lapSeconds: number;
  goals: number;
  gameSpeedKph: number | null;
  rivalSeconds: number;
  rhythmBonus: number;
  boostPercent: number;
  meters: number;
  estimated: boolean;
  points: number;
  streak: number;
  best: number;
  lap: number;
}

export function rivalGap(index: number, elapsed: number, meters: number): number {
  const initial = (index + 1) * 6 + (Math.min(60, elapsed) * (rivals[index] ?? 0)) / 3.6;
  // After the opening minute the leaders trade pulls. Matching the workout
  // and holding a boost is enough to catch them on each recovery.
  const t = Math.max(0, elapsed - 60);
  const pace = [16, 19, 22, 24, targetKph * 1.2][index] ?? 0;
  const surge = index === 4 ? 21 * (1 - Math.cos((2 * Math.PI * t) / 150)) : 0;
  return initial + (t * pace) / 3.6 + surge - meters;
}

export function position(elapsed: number, meters: number): number {
  return 1 + rivals.filter((_, index) => rivalGap(index, elapsed, meters) > 0).length;
}
