import type { TrainerTelemetry, ValueRange } from "./services";
import { trainerWatts } from "./workout";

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
  #sawCadence = false;
  #slowSince: number | undefined;
  #increment = 0;
  #nextRise = 0;
  #usedPacket = 0;

  observeCadence(): void {
    this.#sawCadence = true;
  }

  begin(
    planned: number,
    range: ValueRange | undefined,
    seconds: number,
    packet: number,
    resume: boolean,
  ): number {
    const initial = trainerAdjustedGentleWatts(planned, resume ? EASY_WATTS : 100, range);
    this.#slowSince = undefined;
    this.#usedPacket = packet;
    this.#nextRise = seconds + 1;
    this.#increment = initial < planned ? this.#step(planned - initial, range) : 0;
    this.guidance = initial < planned ? "ERG ready · pedal to build power." : "";
    return initial;
  }

  next(
    planned: number,
    current: number,
    range: ValueRange | undefined,
    seconds: number,
    packet: number,
    data: TrainerTelemetry | null,
  ): number {
    const condition = this.#pedaling(data);
    if (condition === "slow") this.#slowSince ??= seconds;
    else this.#slowSince = undefined;
    this.guidance = "";
    if (this.#slowSince !== undefined && seconds - this.#slowSince >= 3) {
      this.#increment = 0;
      this.#nextRise = seconds + 1;
      this.#usedPacket = packet;
      this.guidance = "ERG eased · rebuild from 50 rpm.";
      return trainerAdjustedGentleWatts(Math.min(planned, current), EASY_WATTS, range);
    }
    if (planned <= current) {
      this.#increment = 0;
      return planned;
    }
    if (condition === "slow") {
      this.guidance = "ERG held · low cadence.";
      return current;
    }
    if (condition === "missing") {
      this.guidance = this.#sawCadence
        ? "ERG held · check cadence signal."
        : "ERG held · waiting for cadence or power.";
      return current;
    }
    this.guidance = `Building to ${planned} W`;
    if (seconds < this.#nextRise) return current;
    if (packet === this.#usedPacket) {
      this.guidance = "ERG held · waiting for fresh trainer data.";
      return current;
    }
    this.#nextRise = seconds + 1;
    this.#usedPacket = packet;
    const gap = planned - current;
    if (gap > MAX_RISE) this.#increment = Math.max(this.#increment, this.#step(gap, range));
    const next = Math.min(planned, current + (this.#increment || gap));
    if (next === planned) {
      this.#increment = 0;
      this.guidance = "";
    }
    return next;
  }

  // A dropout after any cadence reading must not silently switch the guard
  // to power, which can stay positive while the trainer is winding down.
  #pedaling(data: TrainerTelemetry | null): "slow" | "missing" | "ready" {
    const cadence = data?.instantaneousCadenceRpm;
    if (cadence !== undefined) {
      this.observeCadence();
      if (!Number.isFinite(cadence)) return "missing";
      return cadence < SLOW_RPM ? "slow" : "ready";
    }
    const power = data?.instantaneousPowerWatts ?? 0;
    return !this.#sawCadence && Number.isFinite(power) && power > 0 ? "ready" : "missing";
  }

  #step(gap: number, range?: ValueRange): number {
    const grid = Math.max(1, range?.increment ?? 1);
    return grid * Math.max(1, Math.min(Math.floor(MAX_RISE / grid), Math.ceil(gap / (4 * grid))));
  }
}
