import { WORKOUT_OPTIONS, type SpiceLevel, type WorkoutMode } from "./workout";

export const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export const durations = [15, 20, 30, 40, 45, 60] as const;
export const variants = ["classic", "mild", "spicy", "hot"] as const;
export const weeklyGoals = {
  "aerobic-endurance": {
    name: "Ride longer",
    preset: "endurance",
    review: "Did the last few minutes feel as controlled as the first few?",
  },
  climbing: {
    name: "Climb stronger",
    preset: "hills",
    review: "Could you settle back into your rhythm after each rise?",
  },
  bursts: {
    name: "Practice bursts",
    preset: "intervals",
    review: "Did your last effort feel as smooth as the first?",
  },
  easy: { name: "Take it easy", preset: "recovery", review: "How did you feel after the ride?" },
} as const;
export type Weekday = (typeof days)[number];
type Goal = keyof typeof weeklyGoals;
export interface PlannedRide {
  day: Weekday;
  type: "ride";
  preset: Exclude<WorkoutMode, "free">;
  minutes: number;
  variant: SpiceLevel | "classic";
  referenceWatts: "auto";
  purpose?: string;
}
export type Day = PlannedRide | { day: Weekday; type: "rest" };
export interface TrainingWeek {
  type: "open-trainer-week";
  version: 1;
  weekStartsOn: "monday";
  goal: Goal;
  name: string;
  review: string;
  days: Day[];
}

/** Keep the duration and Spice of existing sessions when suggesting a new focus. */
export function newWeek(goal: Goal, available: readonly (Weekday | PlannedRide)[]): TrainingWeek {
  const { name, review, preset } = weeklyGoals[goal];
  let first = true;
  return {
    type: "open-trainer-week",
    version: 1,
    weekStartsOn: "monday",
    name,
    goal,
    review,
    days: days.map((day): Day => {
      const slot = available.find((item) => (typeof item === "string" ? item : item.day) === day);
      if (!slot) return { day, type: "rest" };
      const choice = typeof slot === "string" ? undefined : slot;
      const workout = first || goal === "easy" ? preset : "endurance";
      first = false;
      return {
        day,
        type: "ride",
        preset: workout,
        minutes: choice?.minutes ?? 20,
        variant: choice?.variant ?? "classic",
        referenceWatts: "auto",
      };
    }),
  };
}

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function short(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= 240;
}
function member<T extends string | number>(items: readonly T[], value: unknown): value is T {
  return items.some((item) => item === value);
}
function parseDay(value: unknown, day: Weekday): Day {
  if (!object(value) || value.day !== day)
    throw new Error("Include each day once, Monday through Sunday.");
  if (value.type === "rest") return { type: "rest", day };
  const { preset, minutes, variant, purpose } = value;
  if (
    value.type !== "ride" ||
    !member(
      WORKOUT_OPTIONS.map((item) => item.id),
      preset,
    ) ||
    preset === "free" ||
    !member(durations, minutes) ||
    !member(variants, variant) ||
    value.referenceWatts !== "auto" ||
    (purpose !== undefined && !short(purpose))
  )
    throw new Error(
      "Choose a timed preset, supported duration, Spice and Auto power for " + day + ".",
    );
  return {
    type: "ride",
    day,
    preset,
    minutes,
    variant,
    referenceWatts: "auto",
    ...(purpose ? { purpose } : {}),
  };
}

export function parseWeek(json: string): TrainingWeek {
  const value: unknown = JSON.parse(json);
  if (
    !object(value) ||
    value.type !== "open-trainer-week" ||
    value.version !== 1 ||
    value.weekStartsOn !== "monday" ||
    !short(value.name) ||
    !short(value.review) ||
    typeof value.goal !== "string" ||
    !Object.hasOwn(weeklyGoals, value.goal) ||
    !Array.isArray(value.days) ||
    value.days.length !== days.length
  )
    throw new Error("Choose a version 1 Open Trainer week with seven days.");
  const rows: unknown[] = value.days;
  return {
    type: "open-trainer-week",
    version: 1,
    weekStartsOn: "monday",
    name: value.name,
    goal: value.goal as Goal,
    review: value.review,
    days: days.map((day, i) => parseDay(rows[i], day)),
  };
}
