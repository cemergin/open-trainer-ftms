import { isSessionId, sessionById, type SessionId } from "./sessions";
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
  preset: Exclude<WorkoutMode, "free"> | SessionId;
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

interface WeekExample {
  name: string;
  focus: string;
  goal: Goal;
  review: string;
  rides: Partial<Record<Weekday, [Exclude<SessionId, "ftp-test">, string]>>;
}

export const weekExamples: readonly WeekExample[] = [
  {
    name: "First rides",
    focus: "Find a comfortable pace on two short spins.",
    goal: "easy",
    review: "Which pace could you hold while chatting?",
    rides: {
      tue: ["recovery-ride", "Settle into the saddle and spin lightly."],
      sat: ["social", "Ride at a pace that lets you speak in full sentences."],
    },
  },
  {
    name: "Club week",
    focus: "Practice tempo before a longer weekend ride.",
    goal: "aerobic-endurance",
    review: "Did the second tempo block feel as smooth as the first?",
    rides: {
      tue: ["tempo-blocks", "Keep both ten-minute efforts even."],
      wed: ["recovery-ride", "Spin gently or take the day off."],
      fri: ["social", "Keep it conversational before the weekend."],
      sun: ["base", "Settle into an even pace for the middle 40 minutes."],
    },
  },
  {
    name: "Race prep",
    focus: "Practice changes of pace on two separate days.",
    goal: "bursts",
    review: "Could you settle back into a rhythm after each surge?",
    rides: {
      tue: ["over-unders", "Control the changes in power without sprinting."],
      wed: ["recovery-ride", "Keep the pressure light after yesterday’s efforts."],
      thu: ["base", "Build time in the saddle at a steady effort."],
      sat: ["two-two", "Make the last repeat as strong as the first."],
      sun: ["social", "Ease off and ride at a conversational pace."],
    },
  },
  {
    name: "Recovery week",
    focus: "Cut back after a demanding week. Skip the efforts.",
    goal: "easy",
    review: "Do your legs feel fresher than at the start of the week?",
    rides: {
      wed: ["recovery-ride", "Loosen up with a very easy spin."],
      sun: ["recovery-ride", "Spin lightly or swap this ride for more rest."],
    },
  },
];

export function sessionDay(day: Weekday, preset: SessionId): PlannedRide {
  return {
    day,
    type: "ride",
    preset,
    minutes: sessionById(preset).minutes,
    variant: "classic",
    referenceWatts: "auto",
  };
}

export function exampleWeek({ name, goal, review, rides }: WeekExample): TrainingWeek {
  const slots = days.flatMap((day) => {
    const entry = rides[day];
    return entry ? [{ ...sessionDay(day, entry[0]), purpose: entry[1] }] : [];
  });
  return { ...newWeek(goal, slots), name, review };
}

function nextToEffort(day: Weekday, available: readonly (Weekday | PlannedRide)[]): boolean {
  return available.some((slot) => {
    if (typeof slot === "string" || !isSessionId(slot.preset)) return false;
    const gap = Math.abs(days.indexOf(slot.day) - days.indexOf(day));
    // Weeks repeat, so Sunday and Monday also count as adjacent.
    return (
      (gap === 1 || gap === days.length - 1) &&
      !["recovery-ride", "social", "base"].includes(slot.preset)
    );
  });
}

/** Preserve fixed sessions. Rework only flexible rides, keeping their duration and Spice. */
export function newWeek(goal: Goal, available: readonly (Weekday | PlannedRide)[]): TrainingWeek {
  const { name, review, preset } = weeklyGoals[goal];
  let needsEffort = goal === "climbing" || goal === "bursts";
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
      if (choice && isSessionId(choice.preset)) return { ...choice };
      const effort = needsEffort && !nextToEffort(day, available);
      const workout = effort || goal === "easy" ? preset : "endurance";
      if (effort) needsEffort = false;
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
function isRidePreset(value: unknown): value is PlannedRide["preset"] {
  return isSessionId(value) || WORKOUT_OPTIONS.some(({ id }) => id !== "free" && id === value);
}

function parseDay(value: unknown, day: Weekday): Day {
  if (!object(value) || value.day !== day)
    throw new Error("Include each day once, Monday through Sunday.");
  if (value.type === "rest") return { type: "rest", day };
  const { preset, minutes, variant, purpose } = value;
  if (
    value.type !== "ride" ||
    !isRidePreset(preset) ||
    typeof minutes !== "number" ||
    !member(variants, variant) ||
    (isSessionId(preset)
      ? minutes !== sessionById(preset).minutes || variant !== "classic"
      : !member(durations, minutes)) ||
    value.referenceWatts !== "auto" ||
    (purpose !== undefined && !short(purpose))
  )
    throw new Error(
      "Choose a supported timed ride or fixed session with Auto power for " + day + ".",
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
