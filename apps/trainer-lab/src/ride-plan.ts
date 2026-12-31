import type { RideRecord } from "./ride";
import { suggestedTarget, WORKOUT_OPTIONS, type WorkoutMode } from "./workout";

type History = Pick<
  RideRecord,
  "name" | "simulator" | "completed" | "controlMode" | "referenceWatts" | "intensity"
>;

// Never compound a warm-up and recovery average into the next workout.
export function referenceFor(mode: WorkoutMode, history: readonly History[]): number {
  const preset = WORKOUT_OPTIONS.find((item) => item.id === mode);
  const previous = history.find(
    (ride) =>
      ride.completed &&
      !ride.simulator &&
      ride.controlMode === "erg" &&
      ride.referenceWatts !== undefined &&
      ride.name.split(" · ")[0] === preset?.name,
  );
  if (!previous?.referenceWatts) return suggestedTarget(mode);
  // Reuse a reduction, but never escalate the next workout automatically.
  return suggestedTarget(
    mode,
    (previous.referenceWatts * Math.min(100, previous.intensity ?? 100)) / 100,
  );
}
