import type { SessionId } from "./sessions";
import type { ValueRange } from "./services";

export const WORKOUT_OPTIONS = [
  {
    id: "endurance",
    name: "Steady ride",
    focus: "Aerobic endurance",
    description: "Warm up, find your rhythm, cool down.",
    suggestedWatts: 100,
  },
  {
    id: "intervals",
    name: "Five efforts",
    focus: "Repeat efforts",
    description: "Five short efforts with easy recoveries.",
    suggestedWatts: 100,
  },
  {
    id: "recovery",
    name: "Recovery spin",
    focus: "Active recovery",
    description: "An easy spin with a gentle power target.",
    suggestedWatts: 75,
  },
  {
    id: "tempo",
    name: "Tempo cruise",
    focus: "Sustained power",
    description: "Build into a longer, steady effort.",
    suggestedWatts: 100,
  },
  {
    id: "hills",
    name: "Rolling hills",
    focus: "Hill repeats",
    description: "Three rises and recoveries in an ERG power profile.",
    suggestedWatts: 90,
  },
  {
    id: "mountain",
    name: "Mountain climb",
    focus: "Climbing endurance",
    description: "Climb in one-minute steps, hold the summit, then ease down.",
    suggestedWatts: 90,
  },
  {
    id: "city",
    name: "City surges",
    focus: "Acceleration",
    description: "Push on the straights, spin easy through the bends.",
    suggestedWatts: 90,
  },
  {
    id: "free",
    name: "Free ride",
    focus: "Self-paced",
    description: "Choose your power and ride for as long as you like.",
    suggestedWatts: 100,
  },
] as const;
export type WorkoutMode = (typeof WORKOUT_OPTIONS)[number]["id"];
export type SpiceLevel = "mild" | "spicy" | "hot";
export interface WorkoutStep {
  name: string;
  seconds: number;
  watts: number;
  endWatts?: number;
  cadenceRpm?: number;
  effort: "easy" | "steady" | "hard";
}
export interface Workout {
  sessionId?: SessionId;
  name: string;
  steps: WorkoutStep[];
  seconds: number | null;
  referenceWatts?: number;
  spice?: { mode: Exclude<WorkoutMode, "free">; variation: number; level?: SpiceLevel };
}

type ProfileStep = readonly [name: string, factor: number, effort: WorkoutStep["effort"]];
const PROFILES: Record<Exclude<WorkoutMode, "free" | "city">, readonly ProfileStep[]> = {
  endurance: [["Find your rhythm", 1, "steady"]],
  intervals: Array.from({ length: 5 }, (_, index): ProfileStep[] => [
    [`Effort ${index + 1} of 5`, 1.25, "hard"],
    [`Recovery ${index + 1} of 5`, 0.6, "easy"],
  ]).flat(),
  recovery: [["Easy spinning", 0.7, "easy"]],
  tempo: [
    ["Build momentum", 0.9, "steady"],
    ["Tempo cruise", 1.1, "hard"],
    ["Settle in", 0.95, "steady"],
  ],
  hills: [
    ["First rise", 1.05, "hard"],
    ["Easy valley", 0.65, "easy"],
    ["Second rise", 1.15, "hard"],
    ["Easy valley", 0.65, "easy"],
    ["Final rise", 1.25, "hard"],
    ["Roll home", 0.65, "easy"],
  ],
  mountain: [
    ["Foothills", 0.9, "steady"],
    ["Climbing", 1, "steady"],
    ["High slopes", 1.1, "hard"],
    ["The summit", 1.2, "hard"],
    ["Over the top", 1.05, "hard"],
    ["Descending", 0.85, "steady"],
    ["Back to earth", 0.65, "easy"],
  ],
};

export function suggestedTarget(mode: WorkoutMode, previousReference?: number): number {
  const option = WORKOUT_OPTIONS.find((option) => option.id === mode);
  if (!option) throw new Error("Choose an available workout.");
  const fallback = option.suggestedWatts;
  if (
    previousReference === undefined ||
    !Number.isFinite(previousReference) ||
    previousReference <= 0
  )
    return fallback;
  return Math.min(fallback, Math.max(25, Math.floor(previousReference / 5) * 5));
}

export function createWorkout(mode: WorkoutMode, minutes: number, watts: number): Workout {
  if (!Number.isFinite(watts) || watts < 25 || watts > 600)
    throw new Error("Choose a target from 25 to 600 W.");
  if (!Number.isFinite(minutes) || minutes < 10 || minutes > 120)
    throw new Error("Choose a duration from 10 to 120 minutes.");
  const step = (
    name: string,
    seconds: number,
    factor: number,
    effort: WorkoutStep["effort"],
  ): WorkoutStep => ({ name, seconds, watts: trainerWatts(watts * factor), effort });
  if (mode === "free")
    return {
      name: "Free ride",
      seconds: null,
      steps: [step("Your pace", Infinity, 1, "steady")],
      referenceWatts: watts,
    };
  const seconds = minutes * 60;
  const intense = mode !== "endurance" && mode !== "recovery";
  // Reserve five minutes for the main set, even at the ten-minute minimum.
  const bookend = Math.min(300, intense ? Math.floor((seconds - 300) / 2) : seconds / 6);
  const middle = seconds - bookend * 2;
  // At the durations offered in setup, each unit is one minute. Shorter
  // plans keep the same proportions and still leave five minutes to ride.
  const unit = Math.floor(bookend / 5);
  const warmup = intense
    ? [
        step("Warm up", bookend - 3 * unit, 0.5, "easy"),
        step("Warm up", unit, 0.6, "easy"),
        step("Warm up", unit, 0.7, "easy"),
        step("Warm up", unit, 0.8, "easy"),
      ]
    : [step("Warm up", bookend, 0.6, "easy")];
  const cooldown = intense
    ? [
        step("Cool down", 2 * unit, 0.6, "easy"),
        step("Cool down", unit, 0.5, "easy"),
        step("Cool down", bookend - 3 * unit, 0.4, "easy"),
      ]
    : [step("Cool down", bookend, 0.5, "easy")];
  const steps: WorkoutStep[] = [];
  if (mode === "city") {
    steps.push(...citySprints(middle, trainerWatts(watts * 1.25)));
  } else {
    const profile = PROFILES[mode];
    let remaining = middle;
    for (const [index, [name, factor, effort]] of profile.entries()) {
      const duration =
        index === profile.length - 1
          ? remaining
          : mode === "mountain" && index < 2
            ? 60
            : Math.round(remaining / (profile.length - index));
      steps.push(step(name, duration, factor, effort));
      remaining -= duration;
    }
  }
  const option = WORKOUT_OPTIONS.find((option) => option.id === mode);
  if (!option) throw new Error("Choose an available workout.");
  return {
    name: option.name,
    steps: [...warmup, ...steps, ...cooldown],
    seconds,
    referenceWatts: watts,
  };
}

/** Pick separate efforts across the ride, leaving 60 s for each sprint and 60 s to recover. */
export function sprintSlots(
  count: number,
  seconds: number,
  level: SpiceLevel,
  random: (low: number, high: number) => number,
  capacity: number,
): Set<number> {
  const slots = new Set<number>();
  if (level === "mild") return slots;
  const desired = Math.max(1, Math.floor(seconds / (level === "hot" ? 300 : 600)));
  const total = Math.min(count, desired, capacity);
  for (let i = 0; i < total; i++) {
    const start = Math.floor((i * count) / total);
    const end = Math.floor(((i + 1) * count) / total);
    slots.add(Math.floor(random(start, end)));
  }
  return slots;
}

/** Keep shorter straights between minute sprints, always followed by an easier bend. */
export function citySprints(
  seconds: number,
  peak: number,
  level: SpiceLevel = "spicy",
  random?: (low: number, high: number) => number,
): WorkoutStep[] {
  const { spacing, push, spin, maxSeconds } = {
    mild: { spacing: 200, push: 0.88, spin: 0.57, maxSeconds: 25 },
    spicy: { spacing: 120, push: 0.95, spin: 0.51, maxSeconds: 30 },
    hot: { spacing: 80, push: 1, spin: 0.45, maxSeconds: 24 },
  }[level];
  const count = Math.floor(seconds / spacing);
  // Leave every pair at least 61 seconds so even a 30 s straight has a longer bend.
  const long = random
    ? sprintSlots(count, seconds, level, random, Math.floor((seconds - count * 61) / 60))
    : new Set<number>();
  const shared = seconds - long.size * 60;
  const steps: WorkoutStep[] = [];
  let start = 0;
  for (let i = 1; i <= count; i++) {
    const end = i === count ? shared : Math.round((shared * i) / count);
    const minute = long.has(i - 1);
    const sprint = minute
      ? 60
      : random
        ? Math.round(random(20, maxSeconds))
        : 20 + ((i - 1) % 3) * 5;
    const number = `${i} of ${count}`;
    steps.push(
      {
        name: minute ? `Sprint · Straight ${number}` : `Straight ${number}`,
        seconds: sprint,
        watts: Math.round(peak * (random ? random(push - 0.04, push) : 1 - (i % 3) * 0.04)),
        effort: "hard",
      },
      {
        name: `Bend ${number}`,
        seconds: end - start - (minute ? 0 : sprint),
        watts: Math.round(peak * (random ? random(spin - 0.03, spin + 0.03) : spin)),
        effort: "easy",
      },
    );
    start = end;
  }
  return steps;
}

export function currentStep(
  workout: Workout,
  elapsed: number,
): { step: WorkoutStep; index: number; remaining: number } {
  let start = 0;
  for (const [index, step] of workout.steps.entries()) {
    if (elapsed < start + step.seconds || index === workout.steps.length - 1) {
      const progress = Math.min(1, Math.max(0, (elapsed - start) / step.seconds));
      const target =
        step.endWatts === undefined
          ? step
          : { ...step, watts: step.watts + (step.endWatts - step.watts) * progress };
      return { step: target, index, remaining: Math.max(0, start + step.seconds - elapsed) };
    }
    start += step.seconds;
  }
  throw new Error("The workout has no steps.");
}

export function trainerWatts(watts: number, range?: ValueRange): number {
  if (!Number.isFinite(watts)) throw new Error("Choose a finite power target.");
  const origin = range?.minimum ?? 0;
  const maximum = Math.min(600, range?.maximum ?? 600);
  const increment = Math.max(1, range?.increment ?? 1);
  const minimum = origin + Math.ceil(Math.max(0, -origin) / increment) * increment;
  if (minimum > maximum) throw new Error("The trainer's power range is not supported.");
  const snapped =
    minimum + Math.round((Math.max(minimum, watts) - minimum) / increment) * increment;
  const highest = minimum + Math.floor((maximum - minimum) / increment) * increment;
  return Math.min(highest, Math.max(minimum, snapped));
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds)) return "—";
  const rounded = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(rounded / 60)
    .toString()
    .padStart(2, "0")}:${(rounded % 60).toString().padStart(2, "0")}`;
}
