import {
  citySprints,
  sprintSlots,
  type SpiceLevel,
  type Workout,
  type WorkoutMode,
  type WorkoutStep,
} from "./workout";

export const SPICE_LEVEL_LABELS: Record<SpiceLevel, string> = {
  mild: "Mild",
  spicy: "Spicy",
  hot: "Hot",
};

/** Produce a repeatable variation of a timed preset without changing its bookends. */
export function spiceWorkout(
  workout: Workout,
  mode: WorkoutMode,
  variation: number,
  level: SpiceLevel = "spicy",
): Workout {
  if (mode === "free" || workout.seconds === null) return workout;
  if (!Number.isInteger(variation) || variation < 1 || variation > 9999)
    throw new Error("Choose a variation from 1 to 9999.");
  if (!Object.hasOwn(SPICE_LEVEL_LABELS, level)) throw new Error("Choose Mild, Spicy, or Hot.");
  const start = workout.steps.findIndex((step) => step.name !== "Warm up");
  const end = workout.steps.findIndex((step) => step.name === "Cool down");
  if (start <= 0 || end <= start)
    throw new Error("Choose a preset with a warmup, main section, and cooldown.");

  const original = workout.steps.slice(start, end);
  const peak = Math.min(
    600,
    Math.max(...original.flatMap((step) => [step.watts, step.endWatts ?? step.watts])),
  );
  const seconds = original.reduce((sum, step) => sum + step.seconds, 0);
  // Spread adjacent shuffle numbers before the first sprint slot is chosen.
  let state = Math.imul(variation, 0x27d4eb2d) >>> 0;
  const random = (low: number, high: number): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return low + (high - low) * (state / 4294967296);
  };
  const middle =
    mode === "city"
      ? citySprints(seconds, peak, level, random)
      : spiceProfile(mode, original, seconds, peak, level, random);
  return {
    ...workout,
    name: `${workout.name} · ${SPICE_LEVEL_LABELS[level]} mix ${variation}`,
    steps: [...workout.steps.slice(0, start), ...middle, ...workout.steps.slice(end)],
    spice: { mode, variation, level },
  };
}

function spiceProfile(
  mode: Exclude<WorkoutMode, "free" | "city">,
  original: WorkoutStep[],
  middleSeconds: number,
  peak: number,
  level: SpiceLevel,
  random: (low: number, high: number) => number,
): WorkoutStep[] {
  const ceiling = mode === "recovery" ? Math.max(0, peak - 1) : peak;
  const shape = {
    recovery: { center: 0.94, mild: 0.5, hot: 1.2 },
    endurance: { center: 0.93, mild: 0.45, hot: 1.3 },
    intervals: { center: 0.7, mild: 0.65, hot: 1.25 },
    hills: { center: 0.7, mild: 0.65, hot: 1.2 },
    mountain: { center: 0.75, mild: 0.65, hot: 1.2 },
    tempo: { center: 0.9, mild: 0.55, hot: 1.3 },
  }[mode];
  const timingSwing = level === "mild" ? 0.12 : level === "hot" ? 0.6 : 0.3;
  const power = (factor: number): number => {
    const shaped =
      level === "spicy" ? factor : shape.center + (factor - shape.center) * shape[level];
    return Math.min(ceiling, Math.max(0, Math.round(peak * shaped)));
  };

  const hard = original.reduce((sum, step) => sum + (step.effort === "hard" ? step.seconds : 0), 0);
  const plans: Plan[] = [];
  const add = (name: string, factor: number, effort: WorkoutStep["effort"], weight = 1): void => {
    plans.push({
      step: { name, seconds: 20, watts: power(factor), effort },
      weight: weight * random(1 - timingSwing, 1 + timingSwing),
    });
  };
  const candidates: number[] = [];
  switch (mode) {
    case "recovery":
      for (let i = 1; i <= 8; i++) add(`Easy spin ${i}`, random(0.9, 0.98), "easy");
      break;
    case "endurance": {
      const count = Math.max(3, Math.ceil(middleSeconds / 300));
      for (let i = 1; i <= count; i++) {
        add(`Build momentum ${i}`, random(0.82, 0.87), "steady");
        candidates.push(plans.length);
        add(`Find your rhythm ${i}`, random(0.93, 0.98), "steady", 2);
        add(`Settle in ${i}`, random(0.84, 0.9), "steady");
      }
      break;
    }
    case "intervals":
    case "hills":
    case "tempo":
      return effortPairs(mode, middleSeconds, hard, peak, level, random, power);
    case "mountain":
      add("Foothills", random(0.65, 0.69), "steady");
      add("Climbing", random(0.74, 0.78), "steady");
      add("High slopes", random(0.88, 0.92), "hard");
      candidates.push(plans.length);
      add("The summit", random(0.96, 1), "hard");
      // The shortest climb needs the full minute after a sprint from the easier budget.
      add("Over the top", random(0.83, 0.86), hard < 140 ? "steady" : "hard");
      add("Descending", random(0.65, 0.69), "steady");
      add("Back to earth", random(0.52, 0.56), "easy");
      break;
  }

  return timeEfforts(
    plans,
    candidates,
    middleSeconds,
    peak,
    level,
    random,
    mode === "endurance",
    hard,
  );
}

// A sprint finishes an effort, so selecting all slots never hands unused
// work to recovery. Split each budget proportionally across the same pairs.
function effortPairs(
  mode: "intervals" | "hills" | "tempo",
  seconds: number,
  budget: number,
  peak: number,
  level: SpiceLevel,
  random: (low: number, high: number) => number,
  power: (factor: number) => number,
): WorkoutStep[] {
  const count =
    mode === "intervals" ? 5 : mode === "hills" ? 3 : Math.max(3, Math.ceil(seconds / 300));
  const slots = sprintSlots(count, seconds, level, random, count);
  const durations = effortDurations(count, budget, slots, level, random);
  const steps: WorkoutStep[] = [];
  let hard = 0;
  let rest = 0;
  const peakName = { intervals: "Effort", hills: "Peak", tempo: "Tempo cruise" }[mode];
  const recoveryName = { intervals: "Recovery", hills: "Valley", tempo: "Settle in" }[mode];
  for (const [i, duration] of durations.entries()) {
    const sprint = slots.has(i);
    const label = `${i + 1} of ${count}`;
    const leadName = mode === "hills" && sprint ? "Rise" : peakName;
    const lead = sprint ? duration - 60 : duration;
    if (lead > 0) {
      const factor = !sprint
        ? random(0.9, 0.97)
        : mode === "tempo"
          ? random(0.88, 0.93)
          : random(0.82, 0.88);
      steps.push({
        name: `${leadName} ${label}`,
        seconds: lead,
        watts: power(factor),
        effort: "hard",
      });
    }
    if (sprint)
      steps.push({
        name: `Sprint · ${peakName} ${label}`,
        seconds: 60,
        watts: peak,
        effort: "hard",
      });
    hard += duration;
    const end = Math.round((hard * (seconds - budget)) / budget);
    steps.push({
      name: `${recoveryName} ${label}`,
      seconds: end - rest,
      watts: power(mode === "tempo" ? random(0.75, 0.85) : random(0.44, 0.5)),
      effort: mode === "tempo" ? "steady" : "easy",
    });
    rest = end;
  }
  return steps;
}

function effortDurations(
  count: number,
  budget: number,
  slots: Set<number>,
  level: SpiceLevel,
  random: (low: number, high: number) => number,
): number[] {
  // At short durations a sprint takes the whole effort. Otherwise leave
  // at least 20 s for a lead-in before the final minute.
  const short = budget < count * 80;
  const fixed = short ? slots.size : 0;
  const mean = (budget - fixed * 60) / (count - fixed);
  const swing = { mild: 0.1, spicy: 0.16, hot: 0.25 }[level];
  const jitter = Math.min(mean * swing, mean - (short ? 20 : 80)) / 2;

  let used = 0;
  let flexible = 0;
  return Array.from({ length: count }, (_, i) => {
    if (short && slots.has(i)) return 60;
    flexible++;
    const end =
      flexible === count - fixed
        ? budget - fixed * 60
        : Math.round(flexible * mean + random(-jitter, jitter));
    const duration = end - used;
    used = end;
    return duration;
  });
}

interface Plan {
  step: WorkoutStep;
  weight: number;
}

function timeEfforts(
  plans: Plan[],
  candidates: number[],
  middleSeconds: number,
  peak: number,
  level: SpiceLevel,
  random: (low: number, high: number) => number,
  easySpin: boolean,
  hard: number,
): WorkoutStep[] {
  // Every interval gets 20 seconds. A sprint pair needs 80 more seconds
  // to make both blocks at least one minute. Never stretch the sprint.
  const extra = middleSeconds - plans.length * 20;
  if (extra < 0) throw new Error("Choose a preset lasting at least ten minutes.");
  const slots = sprintSlots(
    candidates.length,
    middleSeconds,
    level,
    random,
    Math.floor(extra / 80),
  );
  for (const [slot, index] of candidates.entries()) {
    if (!slots.has(slot)) continue;
    const push = plans[index];
    const recovery = plans[index + 1];
    if (!push || !recovery) throw new Error("A sprint requires a recovery interval.");
    push.weight = 0;
    push.step = { name: `Sprint · ${push.step.name}`, seconds: 60, watts: peak, effort: "hard" };
    recovery.step.seconds = 60;
    if (easySpin) {
      // These rides already have a steady lead-in before each effort.
      // Put the spare time there so the easy spin lasts one minute.
      recovery.weight = 0;
      recovery.step.name = "Easy spin";
      recovery.step.effort = "easy";
      recovery.step.watts = Math.round(peak * (level === "hot" ? 0.6 : 0.7));
    }
  }

  if (hard) {
    const work = plans.filter(({ step }) => step.effort === "hard");
    const rest = plans.filter(({ step }) => step.effort !== "hard");
    distribute(work, hard);
    distribute(rest, middleSeconds - hard);
  } else distribute(plans, middleSeconds);
  return plans.map(({ step }) => step);
}

function distribute(plans: Plan[], seconds: number): void {
  const flexible = seconds - plans.reduce((sum, plan) => sum + plan.step.seconds, 0);
  const weightSum = plans.reduce((sum, plan) => sum + plan.weight, 0);
  let weightUsed = 0;
  let used = 0;
  for (const { step, weight } of plans) {
    weightUsed += weight;
    const end = Math.round((flexible * weightUsed) / weightSum);
    step.seconds += end - used;
    used = end;
  }
}
