import type { RideRecord } from "./ride";
import { suggestedTarget, WORKOUT_OPTIONS, type Workout, type WorkoutMode } from "./workout";

type History = Pick<
  RideRecord,
  "name" | "simulator" | "completed" | "controlMode" | "referenceWatts" | "intensity"
> &
  Partial<Pick<RideRecord, "seconds" | "workoutElapsed">>;

// Workout position advances on Skip. Active time does not.
export function projectedDuration(
  duration: number | null,
  elapsed: number,
  position: number,
): number | null {
  return duration === null ? null : elapsed + Math.max(0, duration - position);
}

function hasSkips(ride: Pick<History, "seconds" | "workoutElapsed">): boolean {
  return (ride.workoutElapsed ?? 0) > (ride.seconds ?? 0) + 0.001;
}

export function rideOutcome(
  ride: Pick<RideRecord, "completed" | "seconds" | "workoutElapsed" | "openEnded">,
): string {
  if (ride.openEnded) return "Open-ended";
  if (!ride.completed) return "Partial ride";
  return hasSkips(ride) ? "Finished with skips" : "Workout complete";
}

// Never compound a warm-up and recovery average into the next workout.
export function referenceFor(mode: WorkoutMode, history: readonly History[]): number {
  const preset = WORKOUT_OPTIONS.find((item) => item.id === mode);
  const previous = history.find(
    (ride) =>
      ride.completed &&
      !hasSkips(ride) &&
      !ride.simulator &&
      ride.controlMode === "erg" &&
      ride.referenceWatts !== undefined &&
      (ride.name.split(" · ")[0] === preset?.name ||
        (mode === "city" && ride.name.split(" · ")[0] === "City sprints")),
  );
  if (!previous?.referenceWatts) return suggestedTarget(mode);
  // Reuse a reduction, but never escalate the next workout automatically.
  return suggestedTarget(
    mode,
    (previous.referenceWatts * Math.min(100, previous.intensity ?? 100)) / 100,
  );
}

// Keep prescribed ramps intact, including a cooldown already in progress.
export function extendWithSpin(plan: Workout, index: number, seconds: number): Workout["steps"] {
  const steps = [...plan.steps];
  const last = steps.at(-1);
  if (!last) throw new Error("The workout has no steps.");
  let insertion = steps.length;
  while (insertion > 0 && /^cool[ -]?down$/i.test(steps[insertion - 1]?.name ?? "")) insertion--;
  if (index >= insertion) insertion = steps.length;
  const previous = steps[insertion - 1];
  if (!previous) throw new Error("Missing interval before extra spin.");
  const watts = Math.min(previous.endWatts ?? previous.watts, plan.referenceWatts ?? 75);
  // Imported names are arbitrary. Only combine equivalent steady efforts.
  if (
    previous.name === "Extra spin" &&
    previous.effort === "steady" &&
    previous.watts === watts &&
    previous.endWatts === undefined &&
    previous.cadenceRpm === undefined
  ) {
    steps[insertion - 1] = { ...previous, seconds: previous.seconds + seconds };
  } else {
    steps.splice(insertion, 0, { name: "Extra spin", watts, seconds, effort: "steady" });
  }
  return steps;
}
