import { Circuit, circuitMeters, type Race } from "./arcade";
import type { RideRecord, RideSample } from "./ride";
import { rideOutcome } from "./ride-plan";
import type { Workout } from "./workout";

export const medals = [
  { name: "Roll out", detail: "Complete a workout", earned: (r: Race) => r.meters > 0 },
  { name: "In rhythm", detail: "Hold a 30 s streak", earned: (r: Race) => r.best >= 30 },
  { name: "On the line", detail: "Reach a lap goal", earned: (r: Race) => r.goals > 0 },
  {
    name: "Five laps",
    detail: "Cover 5 km in game",
    earned: (r: Race) => r.meters >= 5 * circuitMeters,
  },
] as const;

export function replay(ride: RideRecord): Race {
  return new Circuit().update(ride.samples, ride.distanceKm, ride.controlMode, ride.seconds);
}

// Use an exact workout shape. The visual city never changes the physics.
export function workoutKey(workout: Workout): string {
  return JSON.stringify([
    workout.name,
    workout.seconds,
    workout.sessionId,
    workout.steps.map((s) => [s.seconds, s.watts, s.endWatts, s.cadenceRpm]),
  ]);
}

export interface Challenge {
  startedAt: string;
  simulator: boolean;
  routeId: string | undefined;
  controlMode: RideRecord["controlMode"];
  workout: Workout;
}
export function comparable(r: RideRecord, target: Challenge): boolean {
  return (
    r.startedAt !== target.startedAt &&
    r.simulator === target.simulator &&
    r.controlMode === target.controlMode &&
    r.routeId === target.routeId &&
    rideOutcome(r) === "Workout complete" &&
    !!r.plan &&
    r.seconds > 0 &&
    r.plan.seconds !== null &&
    r.seconds >= r.plan.seconds - 0.001 &&
    (r.simulator || !r.sourceChanges?.some((s) => s.sources.power.simulator)) &&
    workoutKey(r.plan) === workoutKey(target.workout)
  );
}
export async function personalBest(
  records: RideRecord[],
  target: Challenge,
  read: (ride: RideRecord) => Promise<RideRecord>,
  cancelled: () => boolean,
): Promise<Ghost | undefined> {
  let best: RideRecord | undefined;
  let distance = 0;
  for (const r of records) {
    if (cancelled()) return;
    if (!comparable(r, target)) continue;
    const full = await read(r);
    const meters = replay(full).meters;
    if (meters > distance && full.samples.length) {
      best = full;
      distance = meters;
    }
  }
  if (best && !cancelled()) return new Ghost(best);
}

// Rebuild the same game over the archived trace, consuming each sample once.
// The live ride clock excludes pauses, so the ghost stops alongside the rider.
export class Ghost {
  readonly #game = new Circuit();
  readonly #seen: RideSample[] = [];
  constructor(readonly ride: RideRecord) {}
  at(elapsed: number): number | null {
    if (elapsed > this.ride.seconds) return null;
    const samples = this.ride.samples;
    let next = samples[this.#seen.length];
    while (next && next.seconds <= elapsed) {
      this.#seen.push(next);
      next = samples[this.#seen.length];
    }
    const last = this.#seen.at(-1);
    const location = last?.distanceKm ?? 0;
    const gap = (next?.seconds ?? this.ride.seconds) - (last?.seconds ?? 0);
    const fraction = gap > 0 && gap <= 5 ? (elapsed - (last?.seconds ?? 0)) / gap : 0;
    const km = location + ((next?.distanceKm ?? this.ride.distanceKm) - location) * fraction;
    return this.#game.update(this.#seen, km, this.ride.controlMode, elapsed).meters;
  }
}
