import type { ErgState } from "./effort";
import { SIGNAL_WINDOW_MS } from "./ride-signal";
import type { ValueRange } from "./services";
import { trainerWatts } from "./workout";

export interface ErgReading {
  at: number;
  source: string;
  rpm: number | undefined;
  watts: number | undefined;
}

// Control heuristics for smoothing load changes, not rider fitness thresholds.
const SLOW_RPM = 50;
export const EASY_WATTS = 50;
const MAX_RISE = 25;

// The ride checks that the grid includes a low target before taking control. Round down if the nearest step overshoots.
function trainerAdjustedGentleWatts(watts: number, ceiling: number, range?: ValueRange): number {
  const snapped = trainerWatts(Math.min(watts, ceiling), range);
  const grid = Math.max(1, range?.increment ?? 1);
  return snapped > ceiling ? trainerWatts(snapped - grid, range) : snapped;
}

// The ride owns all FTMS writes and passes the last acknowledged watts back in.
// There are no background timers or queued future targets to outlive Pause/Stop.
export class ErgTransition {
  guidance = "";
  state: ErgState | undefined;
  #sawCadence = false;
  #slowSince: number | undefined;
  #increment = 0;
  #nextRise = 0;
  #usedAt = -Infinity;
  #lastSlow: ErgReading | undefined;

  observeCadence(): void {
    this.#sawCadence = true;
  }

  begin(planned: number, range: ValueRange | undefined, seconds: number, resume: boolean): number {
    const initial = trainerAdjustedGentleWatts(planned, resume ? EASY_WATTS : 100, range);
    this.#slowSince = undefined;
    this.#lastSlow = undefined;
    this.#nextRise = seconds + 1;
    this.#increment = initial < planned ? this.#step(planned - initial, range) : 0;
    this.state = initial < planned ? "building" : undefined;
    this.guidance = initial < planned ? "ERG ready · pedal to build power." : "";
    return initial;
  }

  next(
    planned: number,
    current: number,
    range: ValueRange | undefined,
    seconds: number,
    data: ErgReading | undefined,
  ): number {
    const condition = this.#pedaling(data);
    this.state = undefined;
    this.guidance = "";
    if (this.#sustainedSlow(condition === "slow" ? data : undefined)) {
      this.#increment = 0;
      this.#nextRise = seconds + 1;
      this.#usedAt = data?.at ?? this.#usedAt;
      this.state = "eased";
      this.guidance = "ERG eased · rebuild from 50 rpm.";
      return trainerAdjustedGentleWatts(Math.min(planned, current), EASY_WATTS, range);
    }
    if (planned <= current) {
      this.#increment = 0;
      return planned;
    }
    if (condition === "slow") {
      this.state = "low-cadence";
      this.guidance = "ERG held · low cadence.";
      return current;
    }
    if (condition === "missing") {
      this.state = "missing-signal";
      this.guidance = this.#sawCadence
        ? "ERG held · check cadence signal."
        : "ERG held · waiting for cadence or power.";
      return current;
    }
    this.state = "building";
    this.guidance = `Building to ${planned} W`;
    if (seconds < this.#nextRise) return current;
    if (!data || data.at <= this.#usedAt) {
      this.state = "missing-signal";
      this.guidance = "ERG held · waiting for fresh trainer data.";
      return current;
    }
    this.#nextRise = seconds + 1;
    this.#usedAt = data.at;
    const gap = planned - current;
    if (gap > MAX_RISE) this.#increment = Math.max(this.#increment, this.#step(gap, range));
    const next = Math.min(planned, current + (this.#increment || gap));
    if (next === planned) {
      this.#increment = 0;
      this.state = undefined;
      this.guidance = "";
    }
    return next;
  }

  // Only time between fresh low readings counts. Repeated ticks, gaps and
  // switching sensors cannot confirm a sustained slow cadence.
  #sustainedSlow(data: ErgReading | undefined): boolean {
    const last = this.#lastSlow;
    this.#lastSlow = data;
    if (!data) return false;
    if (data.source !== last?.source || data.at < last.at || data.at - last.at > SIGNAL_WINDOW_MS)
      this.#slowSince = data.at;
    return this.#slowSince !== undefined && data.at - this.#slowSince >= 3000;
  }

  // A dropout after any cadence reading must not silently switch the guard
  // to power, which can stay positive while the trainer is winding down.
  #pedaling(data: ErgReading | undefined): "slow" | "missing" | "ready" {
    const cadence = data?.rpm;
    if (cadence !== undefined) {
      this.observeCadence();
      if (!Number.isFinite(cadence)) return "missing";
      return cadence < SLOW_RPM ? "slow" : "ready";
    }
    const power = data?.watts ?? 0;
    return !this.#sawCadence && Number.isFinite(power) && power > 0 ? "ready" : "missing";
  }

  #step(gap: number, range?: ValueRange): number {
    const grid = Math.max(1, range?.increment ?? 1);
    return grid * Math.max(1, Math.min(Math.floor(MAX_RISE / grid), Math.ceil(gap / (4 * grid))));
  }
}
