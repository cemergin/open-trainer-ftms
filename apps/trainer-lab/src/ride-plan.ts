import type { RideRecord } from "./ride";
import { suggestedTarget, WORKOUT_OPTIONS, type WorkoutMode } from "./workout";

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
