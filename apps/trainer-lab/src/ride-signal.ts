import type { SensorSourceSnapshot, TrainerTelemetry } from "./services";

// Indoor Bike Data can arrive in pieces. Track arrival time for each field,
// separately from the connection watchdog. No smoothing is applied here.
const fields = [
  "instantaneousPowerWatts",
  "instantaneousCadenceRpm",
  "instantaneousSpeedKph",
  "heartRateBpm",
] as const;
type Field = (typeof fields)[number];
export const SIGNAL_WINDOW_MS = 2500;

export class RideSignal {
  readonly #latest = new Map<Field, { packet: TrainerTelemetry; at: number }>();

  receive(packet: TrainerTelemetry, at: number): void {
    for (const field of fields) {
      if (packet[field] !== undefined) this.#latest.set(field, { packet, at });
    }
  }

  reset(): void {
    this.#latest.clear();
  }

  get powerAt(): number | undefined {
    return this.#latest.get("instantaneousPowerWatts")?.at;
  }

  get cadenceAt(): number | undefined {
    return this.#latest.get("instantaneousCadenceRpm")?.at;
  }

  readings(now: number, packet: TrainerTelemetry): TrainerTelemetry {
    const readings = { ...packet };
    delete readings.instantaneousPowerWatts;
    delete readings.instantaneousSpeedKph;
    delete readings.instantaneousCadenceRpm;
    delete readings.heartRateBpm;
    for (const [field, { packet, at }] of this.#latest) {
      const value = packet[field];
      if (
        value !== undefined &&
        Number.isFinite(value) &&
        at <= now &&
        now - at <= SIGNAL_WINDOW_MS
      )
        readings[field] = value;
    }
    return readings;
  }
}

const STOP_DELAY_MS = 20_000;
const NOTICE_MS = 10_000;
const PEDAL_POWER_W = 20;

// Ignore a short cadence dropout and any stop contradicted by meaningful
// measured power. This decision never raises the load or overrides ERG easing.
export class PedalPause {
  #since: number | undefined;
  #lastLow: number | undefined;
  #source: string | undefined;

  reset(): void {
    this.#since = this.#lastLow = undefined;
  }

  observe(
    readings: TrainerTelemetry | null,
    now: number,
    at: number | undefined,
    source?: SensorSourceSnapshot["cadence"],
  ): void {
    const rpm = readings?.instantaneousCadenceRpm;
    if (
      at === undefined ||
      at > now ||
      now - at > SIGNAL_WINDOW_MS ||
      rpm === undefined ||
      !Number.isFinite(rpm) ||
      rpm >= 20 ||
      (readings?.instantaneousPowerWatts ?? 0) >= PEDAL_POWER_W
    ) {
      this.reset();
      return;
    }
    const key = JSON.stringify(source);
    if (
      key !== this.#source ||
      this.#lastLow === undefined ||
      at - this.#lastLow > SIGNAL_WINDOW_MS
    )
      this.#since = at;
    this.#source = key;
    this.#lastLow = at;
  }

  get countdown(): number | null {
    if (this.#since === undefined || this.#lastLow === undefined) return null;
    const remaining = STOP_DELAY_MS - (this.#lastLow - this.#since);
    return remaining > NOTICE_MS ? null : Math.max(0, Math.ceil(remaining / 1000));
  }
}
