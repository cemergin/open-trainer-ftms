import { powerZone, zoneLimits } from "./analysis";
import type { ValueRange } from "./services";
import { trainerWatts, type Workout, type WorkoutMode } from "./workout";

// Optional reference examples, before the preset's own power multipliers.
// The rider can compare the resulting peak and zone times before applying.
const referencePercent: Record<WorkoutMode, number> = {
  recovery: 65,
  endurance: 65,
  tempo: 75,
  hills: 75,
  mountain: 75,
  intervals: 80,
  city: 80,
  free: 65,
};

export function ftpReference(mode: WorkoutMode, ftp: number): number | undefined {
  const reference = 5 * Math.floor((ftp * referencePercent[mode]) / 500);
  return reference >= 25 ? reference : undefined;
}

interface PowerPreview {
  hard: number;
  longest: number;
  peak: number;
  zones: number[];
}

export function powerPreview(workout: Workout, ftp?: number, range?: ValueRange): PowerPreview {
  const zones = Array<number>(zoneLimits.length + 1).fill(0);
  let hard = 0,
    longest = 0,
    peak = 0,
    stretch = 0;
  for (const step of workout.steps) {
    const start = step.watts;
    const end = step.endWatts ?? start;
    peak = Math.max(peak, trainerWatts(Math.max(start, end), range));
    if (!Number.isFinite(step.seconds)) continue;
    // A surge and its lead-in belong to one continuous hard effort.
    stretch = step.effort === "hard" ? stretch + step.seconds : 0;
    longest = Math.max(longest, stretch);
    if (stretch > 0) hard += step.seconds;
    if (ftp === undefined) continue;
    // Constant blocks need one lookup. Estimate imported ramps at 1 s
    // midpoints, snapping each target to the connected trainer's power grid.
    const slices = start === end ? 1 : Math.ceil(step.seconds);
    for (let i = 0; i < slices; i++) {
      const watts = trainerWatts(start + ((end - start) * (i + 0.5)) / slices, range);
      const zone = powerZone(watts, ftp);
      zones[zone] = (zones[zone] ?? 0) + step.seconds / slices;
    }
  }
  return { hard, longest, peak, zones };
}
