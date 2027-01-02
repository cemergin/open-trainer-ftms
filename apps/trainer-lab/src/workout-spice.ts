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
      : spiceProfile(mode, seconds, peak, level, random);
  return {
    ...workout,
    name: `${workout.name} · ${SPICE_LEVEL_LABELS[level]} mix ${variation}`,
    steps: [...workout.steps.slice(0, start), ...middle, ...workout.steps.slice(end)],
    spice: { mode, variation, level },
  };
}

function spiceProfile(
  mode: Exclude<WorkoutMode, "free" | "city">,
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
    case "endurance":
    case "tempo": {
      const tempo = mode === "tempo";
      const count = Math.max(3, Math.ceil(middleSeconds / 300));
      for (let i = 1; i <= count; i++) {
        add(`Build momentum ${i}`, random(0.82, 0.87), "steady");
        candidates.push(plans.length);
        add(
          tempo ? `Tempo cruise ${i}` : `Find your rhythm ${i}`,
          random(0.93, 0.98),
          tempo ? "hard" : "steady",
          2,
        );
        add(`Settle in ${i}`, random(0.84, 0.9), "steady");
      }
      break;
    }
    case "intervals":
      for (let i = 1; i <= 5; i++) {
        candidates.push(plans.length);
        add(`Effort ${i} of 5`, random(0.9, 0.98), "hard");
        add(`Recovery ${i} of 5`, random(0.44, 0.5), "easy");
      }
      break;
    case "hills":
      for (let i = 1; i <= 3; i++) {
        add(`Rise ${i}`, random(0.66, 0.76), "steady");
        candidates.push(plans.length);
        add(`Peak ${i}`, random(0.88, 0.98), "hard");
        add(`Valley ${i}`, random(0.46, 0.54), "easy");
      }
      break;
    case "mountain":
      add("Foothills", random(0.65, 0.69), "steady");
      add("Climbing", random(0.74, 0.78), "steady");
      add("High slopes", random(0.83, 0.86), "hard");
      candidates.push(plans.length);
      add("The summit", random(0.96, 1), "hard");
      add("Over the top", random(0.75, 0.79), "steady");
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
    mode === "tempo" || mode === "endurance",
  );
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

  const flexible = extra - slots.size * 80;
  const weightSum = plans.reduce((sum, plan) => sum + plan.weight, 0);
  let weightUsed = 0;
  let used = 0;
  return plans.map(({ step, weight }) => {
    weightUsed += weight;
    const end = Math.round((flexible * weightUsed) / weightSum);
    const seconds = step.seconds + (end - used);
    used = end;
    return { ...step, seconds };
  });
}
