import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createWorkout,
  currentStep,
  type SpiceLevel,
  type Workout,
  type WorkoutMode,
} from "../src/workout";
import { profileFromWorkout, workoutFromProfile } from "../src/workout-profile";
import { SPICE_LEVEL_LABELS, spiceWorkout } from "../src/workout-spice";
import { mountWorkoutSpice } from "../src/ui/workout-spice";
import { durations as offeredMinutes } from "../src/training-week";

const modes: Exclude<WorkoutMode, "free" | "city">[] = [
  "recovery",
  "endurance",
  "intervals",
  "hills",
  "mountain",
  "tempo",
];
const durations = [10, 15, 20, 30, 40, 45, 60, 120];
const variations = [1, 2, 3, 17, 42, 100, 999, 5000, 9999];
const levels: SpiceLevel[] = ["mild", "spicy", "hot"];

function mainSet(workout: Workout): Workout["steps"] {
  return workout.steps.filter((step) => !["Warm up", "Cool down"].includes(step.name));
}

describe("preset workout variations", () => {
  it.each([10, 12, 15, 20, 30])(
    "holds level steps through warm-up and cooldown over %i minutes",
    (minutes) => {
      const bookend = Math.min(300, (minutes * 60 - 300) / 2);
      for (const mode of ["city", "intervals", "hills", "tempo", "mountain"] as const) {
        const base = createWorkout(mode, minutes, 100);
        const mixes = levels.map((level) => spiceWorkout(base, mode, 42, level));
        for (const workout of [base, ...mixes]) {
          expect(workout.steps.slice(0, 4)).toEqual(base.steps.slice(0, 4));
          expect(workout.steps.slice(-3)).toEqual(base.steps.slice(-3));
          expect(workout.steps.slice(0, 4).map((s) => s.watts)).toEqual([50, 60, 70, 80]);
          expect(workout.steps.slice(-3).map((s) => s.watts)).toEqual([60, 50, 40]);
          expect(currentStep(workout, bookend - 0.01).step.watts).toBe(80);
          expect(currentStep(workout, bookend).index).toBe(4);
          expect(currentStep(workout, minutes * 60 - bookend).step.name).toBe("Cool down");
          expect(workout.steps.every((s) => s.endWatts === undefined)).toBe(true);
          expect(workout.steps.reduce((sum, s) => sum + s.seconds, 0)).toBe(minutes * 60);
        }
      }
    },
  );

  it("holds the mountain targets for a full minute and changes exactly at the boundary", () => {
    const climb = createWorkout("mountain", 20, 100);
    for (const [start, watts] of [
      [240, 80],
      [300, 90],
      [360, 100],
    ] as const) {
      expect(currentStep(climb, start).remaining).toBe(60);
      for (const offset of [0, 30, 59.999])
        expect(currentStep(climb, start + offset).step.watts).toBe(watts);
    }
  });

  it("moves the first minute sprint between consecutive City mixes", () => {
    const base = createWorkout("city", 20, 100);
    const firstSprint = (mix: number): number =>
      spiceWorkout(base, "city", mix, "spicy").steps.findIndex((s) => s.name.startsWith("Sprint"));
    expect(firstSprint(1)).not.toBe(firstSprint(2));
  });

  it("keeps six, ten and fifteen city sprints at thirty minutes", () => {
    const base = createWorkout("city", 30, 100);
    expect(
      levels.map(
        (level) =>
          spiceWorkout(base, "city", 42, level).steps.filter((s) => s.effort === "hard").length,
      ),
    ).toEqual([6, 10, 15]);
  });

  it.each(durations)("keeps short city straights and longer bends over %i minutes", (minutes) => {
    const base = createWorkout("city", minutes, 100);
    const mixes = levels.map((level) => spiceWorkout(base, "city", 42, level));
    for (const workout of [base, ...mixes]) {
      expect(workoutFromProfile(profileFromWorkout(workout)).seconds).toBe(minutes * 60);
      expect(workout.steps[0]).toEqual(base.steps[0]);
      expect(workout.steps.at(-1)).toEqual(base.steps.at(-1));
      const main = mainSet(workout);
      expect(main.length % 2).toBe(0);
      for (let i = 0; i < main.length; i += 2) {
        const straight = main[i];
        const bend = main[i + 1];
        if (!straight || !bend) throw new Error("Expected a straight followed by a bend.");
        expect(straight.effort).toBe("hard");
        expect(straight.seconds).toBeGreaterThanOrEqual(20);
        if (straight.name.startsWith("Sprint")) expect(straight.seconds).toBe(60);
        else expect(straight.seconds).toBeLessThanOrEqual(30);
        expect(straight.watts).toBeLessThanOrEqual(125);
        expect(bend.effort).toBe("easy");
        expect(bend.seconds).toBeGreaterThan(straight.seconds);
        expect(bend.watts).toBeLessThan(straight.watts);
      }
    }
    const peaks = mixes.map((w) =>
      Math.max(...w.steps.flatMap((s) => [s.watts, s.endWatts ?? s.watts])),
    );
    const counts = mixes.map((w) => w.steps.length);
    for (const values of [peaks, counts])
      expect(values).toEqual([...new Set(values)].sort((a, b) => a - b));
  });

  it.each(levels)("reproduces each %s city mix and shuffles its actual targets", (level) => {
    const base = createWorkout("city", 20, 600);
    const mix = spiceWorkout(base, "city", 1, level);
    expect(mix.spice).toEqual({ mode: "city", variation: 1, level });
    expect(mix).toEqual(spiceWorkout(base, "city", 1, level));
    expect(mix.steps).not.toEqual(spiceWorkout(base, "city", 2, level).steps);
    expect(workoutFromProfile(profileFromWorkout(mix)).steps).toEqual(mix.steps);
  });

  it.each(modes.flatMap((mode) => levels.map((level) => [mode, level] as const)))(
    "preserves %s %s duration and bookends across supported settings",
    (mode, level) => {
      for (const minutes of durations) {
        for (const watts of [25, 75, 100, 300, 600]) {
          const base = createWorkout(mode, minutes, watts);
          const before = structuredClone(base);
          const peak = Math.min(600, Math.max(...base.steps.map((step) => step.watts)));
          for (const variation of variations) {
            const workout = spiceWorkout(base, mode, variation, level);
            expect(workout.seconds).toBe(base.seconds);
            expect(workout.steps.reduce((sum, step) => sum + step.seconds, 0)).toBeCloseTo(
              minutes * 60,
              6,
            );
            expect(workout.steps[0]).toEqual(base.steps[0]);
            expect(workout.steps.at(-1)).toEqual(base.steps.at(-1));
            expect(workout.name).toBe(
              `${base.name} · ${SPICE_LEVEL_LABELS[level]} mix ${variation}`,
            );
            expect(workout.spice).toEqual({ mode, variation, level });
            const main = mainSet(workout);
            expect(main.length).toBeLessThanOrEqual(3 * Math.max(4, Math.ceil(minutes / 5)));
            for (const step of main) {
              expect(Number.isInteger(step.seconds)).toBe(true);
              expect(step.seconds).toBeGreaterThanOrEqual(20 - 1e-6);
              expect(step.endWatts).toBeUndefined();
              expect(step.watts).toBeGreaterThan(0);
              expect(step.watts).toBeLessThanOrEqual(peak);
            }
            const roundtrip = workoutFromProfile(profileFromWorkout(workout));
            expect(roundtrip.steps).toEqual(workout.steps);
            expect(roundtrip.seconds).toBeCloseTo(workout.seconds ?? 0, 6);
          }
          expect(base).toEqual(before);
        }
      }
    },
  );

  it.each(modes.flatMap((mode) => levels.map((level) => [mode, level] as const)))(
    "reproduces %s %s variations while changing the actual profile",
    (mode, level) => {
      const base = createWorkout(mode, 20, 100);
      const profiles = new Set<string>();
      for (let variation = 1; variation <= 100; variation++) {
        const workout = spiceWorkout(base, mode, variation, level);
        expect(spiceWorkout(base, mode, variation, level)).toEqual(workout);
        profiles.add(JSON.stringify(workout.steps));
      }
      expect(profiles.size).toBe(100);
    },
  );

  it.each(levels)("keeps %s recovery easy and steady rides within the reference", (level) => {
    for (const variation of variations) {
      const recovery = mainSet(
        spiceWorkout(createWorkout("recovery", 15, 100), "recovery", variation, level),
      );
      for (const step of recovery) {
        expect(step.effort).toBe("easy");
        expect(step.watts).toBeGreaterThanOrEqual(62);
        expect(step.watts).toBeLessThan(70);
      }
      const endurance = mainSet(
        spiceWorkout(createWorkout("endurance", 15, 100), "endurance", variation, level),
      );
      expect(endurance.every((step) => step.watts <= 100 && step.watts >= 60)).toBe(true);
      if (level === "mild") expect(endurance.every((step) => step.effort === "steady")).toBe(true);
    }
  });

  it.each([...modes, "city"] as const)(
    "schedules complete minute sprints with recovery in %s",
    (mode) => {
      for (const level of levels)
        for (const minutes of durations)
          for (const seed of [1, 2, 42, 9999]) {
            const base = createWorkout(mode, minutes, 100);
            const main = mainSet(spiceWorkout(base, mode, seed, level));
            const sprints = main.filter((step) => step.name.startsWith("Sprint · "));
            if (level === "mild" || mode === "recovery") expect(sprints).toHaveLength(0);
            else expect(sprints.length).toBeGreaterThan(0);
            for (const sprint of sprints) {
              const i = main.indexOf(sprint);
              expect(sprint).toMatchObject({ seconds: 60, effort: "hard" });
              expect(sprint.watts).toBeGreaterThan(main[i - 1]?.watts ?? 80);
              expect(main[i + 1]?.seconds).toBeGreaterThanOrEqual(60);
              expect(main[i + 1]?.watts).toBeLessThan(sprint.watts);
            }
          }
    },
  );

  it.each(["hills", "tempo", "mountain"] as const)("preserves Classic hard time on %s", (mode) => {
    const hard = (workout: Workout): number =>
      workout.steps.reduce((total, step) => total + (step.effort === "hard" ? step.seconds : 0), 0);
    for (const minutes of durations) {
      const base = createWorkout(mode, minutes, 100);
      for (const level of levels)
        for (const seed of variations)
          expect(hard(spiceWorkout(base, mode, seed, level))).toBe(hard(base));
    }
  });

  it.each(offeredMinutes)("checks every Five efforts mix over %i minutes", (minutes) => {
    const base = createWorkout("intervals", minutes, 100);
    const budget = mainSet(base)
      .filter((step) => step.effort === "hard")
      .reduce((seconds, step) => seconds + step.seconds, 0);
    for (const level of levels) {
      for (let seed = 1; seed <= 9999; seed++) {
        const steps = mainSet(spiceWorkout(base, "intervals", seed, level));
        let work = 0,
          rest = 0,
          pairs = 0;
        for (const [i, step] of steps.entries()) {
          if (step.effort === "hard") work += step.seconds;
          else {
            rest += step.seconds;
            pairs++;
            if (rest !== work || step.seconds > Math.max(60, budget / 4))
              throw new Error(`Unbalanced recovery in ${level} mix ${seed} at ${step.name}`);
          }
          if (step.name.startsWith("Sprint")) {
            const recovery = steps[i + 1];
            if (
              step.seconds !== 60 ||
              recovery?.effort !== "easy" ||
              recovery.seconds < 60 ||
              recovery.watts >= step.watts
            )
              throw new Error(`Invalid sprint in ${level} mix ${seed} at ${step.name}`);
          }
          if (step.seconds < 20 || step.watts > 125)
            throw new Error(`Invalid step in ${level} mix ${seed} at ${step.name}`);
        }
        if (pairs !== 5 || work !== budget || rest !== budget)
          throw new Error(`Changed effort budget in ${level} mix ${seed}`);
      }
    }
  });

  it("avoids a flat lead-in when a Hot Tempo surge rounds to the nearest watt", () => {
    const base = createWorkout("tempo", 60, 25);
    for (const seed of variations) {
      const steps = spiceWorkout(base, "tempo", seed, "hot").steps;
      for (const [i, step] of steps.entries())
        if (step.name.startsWith("Sprint")) expect(steps[i - 1]?.watts).toBeLessThan(step.watts);
    }
  });

  it.each(levels)("retains five alternating %s efforts and recoveries", (level) => {
    for (const variation of variations) {
      const main = mainSet(
        spiceWorkout(createWorkout("intervals", 10, 100), "intervals", variation, level),
      );
      expect(main.map((step) => step.effort)).toEqual(
        Array.from({ length: 5 }, () => ["hard", "easy"]).flat(),
      );
      expect(
        main
          .filter((step) => step.effort === "hard")
          .every((step) => (step.endWatts ?? step.watts) >= 100),
      ).toBe(true);
      expect(
        main
          .filter((step) => step.effort === "easy")
          .every((step) => (step.endWatts ?? step.watts) <= 75),
      ).toBe(true);
    }
  });

  it.each(levels)("makes three rolling %s hills and a single mountain summit", (level) => {
    for (const variation of variations) {
      const hills = mainSet(
        spiceWorkout(createWorkout("hills", 30, 100), "hills", variation, level),
      );
      expect(hills.filter((step) => step.name.includes("Peak"))).toHaveLength(3);
      expect(hills.filter((step) => step.name.startsWith("Valley"))).toHaveLength(3);
      const mountain = mainSet(
        spiceWorkout(createWorkout("mountain", 30, 100), "mountain", variation, level),
      );
      expect(mountain[3]?.name).toContain("The summit");
      for (const [index, step] of mountain.entries()) {
        const previous = mountain[index - 1];
        if (previous) expect(Math.sign(step.watts - previous.watts)).toBe(index <= 3 ? 1 : -1);
      }
    }
  });

  it.each(modes)(
    "makes %s seasoning alter the power and timing, within the same peak limit",
    (mode) => {
      const base = createWorkout(mode, 30, 300);
      const spread = (level: SpiceLevel): { power: number; duration: number } => {
        let power = 0;
        let duration = 0;
        for (const variation of variations) {
          const main = mainSet(spiceWorkout(base, mode, variation, level));
          const watts = main.flatMap((step) => [step.watts, step.endWatts ?? step.watts]);
          const seconds = main.map((step) => step.seconds);
          power += Math.max(...watts) - Math.min(...watts);
          duration += Math.max(...seconds) - Math.min(...seconds);
        }
        return { power, duration };
      };
      const mild = spread("mild");
      const spicy = spread("spicy");
      const hot = spread("hot");
      expect(mild.power).toBeLessThan(spicy.power);
      expect(spicy.power).toBeLessThan(hot.power);
      expect(mild.duration).toBeLessThan(spicy.duration);
      expect(spicy.duration).toBeLessThan(hot.duration);
    },
  );

  it("defaults to Spicy and gives Hot more one-minute efforts when space allows", () => {
    for (const mode of ["city", "endurance", "tempo", "hills", "intervals"] as const) {
      const base = createWorkout(mode, 30, 100);
      expect(spiceWorkout(base, mode, 42)).toEqual(spiceWorkout(base, mode, 42, "spicy"));
      const counts = levels.map(
        (level) =>
          spiceWorkout(base, mode, 42, level).steps.filter((s) => s.name.startsWith("Sprint"))
            .length,
      );
      expect(counts).toEqual([0, 2, mode === "hills" ? 3 : 4]);
    }
  });

  it("leaves free rides untouched and rejects invalid indices", () => {
    const free = createWorkout("free", 20, 100);
    expect(spiceWorkout(free, "free", 1)).toBe(free);
    const base = createWorkout("endurance", 20, 100);
    for (const variation of [0, -1, 1.5, 10000, NaN, Infinity])
      expect(() => spiceWorkout(base, "endurance", variation)).toThrow(/1 to 9999/);
  });
});

class SpiceElement extends EventTarget {
  hidden = false;
  value = "";
  checked = false;
  disabled = false;
  textContent = "";
  dataset: Record<string, string> = {};
}

function mountSpiceControls(): {
  controls: ReturnType<typeof mountWorkoutSpice>;
  refresh: ReturnType<typeof vi.fn>;
  element: (id: string) => SpiceElement;
  setMode: (next: WorkoutMode) => void;
} {
  const elements = new Map(
    [
      "spice-classic",
      "spice-mild",
      "spice-spicy",
      "spice-hot",
      "spice-shuffle",
      "spice-setting",
      "spice-index",
      "spice-help",
    ].map((id) => [id, new SpiceElement()]),
  );
  for (const name of ["HTMLElement", "HTMLInputElement", "HTMLSelectElement", "HTMLButtonElement"])
    vi.stubGlobal(name, SpiceElement);
  vi.stubGlobal("document", { getElementById: (id: string) => elements.get(id) });
  let mode: WorkoutMode = "hills";
  const refresh = vi.fn();
  const controls = mountWorkoutSpice(() => mode, refresh);
  return {
    controls,
    refresh,
    element: (id: string) => {
      const element = elements.get(`spice-${id}`);
      if (!element) throw new Error(`Unknown Spice control: ${id}`);
      return element;
    },
    setMode: (next: WorkoutMode) => {
      mode = next;
    },
  };
}

describe("Spice level controls", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("applies the selected level immediately and remembers each mix when switching back from Classic", () => {
    const { controls, element, setMode, refresh } = mountSpiceControls();
    const hills = createWorkout("hills", 20, 100);
    element("hot").dispatchEvent(new Event("change"));
    expect(refresh).toHaveBeenCalledOnce();
    expect(controls.apply(hills, "hills", "erg").spice).toEqual({
      mode: "hills",
      variation: 1,
      level: "hot",
    });
    element("shuffle").dispatchEvent(new Event("click"));
    expect(controls.apply(hills, "hills", "erg").spice).toEqual({
      mode: "hills",
      variation: 2,
      level: "hot",
    });

    setMode("intervals");
    const intervals = createWorkout("intervals", 20, 100);
    controls.update(intervals, "intervals", "erg", false, false);
    expect(element("classic").checked).toBe(true);
    expect(element("hot").checked).toBe(false);
    element("mild").dispatchEvent(new Event("change"));
    expect(controls.apply(intervals, "intervals", "erg").spice).toEqual({
      mode: "intervals",
      variation: 1,
      level: "mild",
    });

    setMode("hills");
    const hot = controls.apply(hills, "hills", "erg");
    controls.update(hot, "hills", "erg", false, false);
    expect(element("hot").checked).toBe(true);
    expect(element("setting").dataset.level).toBe("hot");
    expect(element("index").textContent).toBe("Hot mix 2");
    element("classic").dispatchEvent(new Event("change"));
    expect(controls.apply(hills, "hills", "erg")).toBe(hills);
    element("hot").dispatchEvent(new Event("change"));
    expect(controls.apply(hills, "hills", "erg")).toEqual(hot);
  });

  it.each([...levels, undefined])("restores a saved %s level and legacy Spicy mixes", (level) => {
    const { controls, element } = mountSpiceControls();
    const base = createWorkout("hills", 30, 100);
    const saved = spiceWorkout(base, "hills", 42, level);
    if (level === undefined) saved.spice = { mode: "hills", variation: 42 };
    controls.restore(saved);
    const restored = controls.apply(base, "hills", "erg");
    expect(restored.steps).toEqual(saved.steps);
    expect(restored.spice).toEqual({ mode: "hills", variation: 42, level: level ?? "spicy" });
    controls.update(saved, "hills", "erg", false, false);
    expect(element(level ?? "spicy").checked).toBe(true);
  });

  it.each([
    ["city", 30, "spicy", "2 × 1 min sprints · 8 short pushes"],
    ["city", 15, "spicy", "1 × 1 min sprint · 1 short push"],
    ["city", 15, "mild", "1 short push · "],
    ["city", 30, "mild", "6 short pushes · "],
    ["hills", 30, "hot", "3 × 1 min sprints · recover after each"],
    ["recovery", 30, "hot", "Easy steps throughout · no sprints"],
  ] as const)(
    "explains %s over %i minutes on %s before the ride",
    (mode, minutes, level, expected) => {
      const { controls, element } = mountSpiceControls();
      controls.update(
        spiceWorkout(createWorkout(mode, minutes, 100), mode, 2, level),
        mode,
        "erg",
        false,
        false,
      );
      expect(element("help").textContent).toContain(expected);
    },
  );

  it("locks all spice choices and only shuffles active mixes", () => {
    const { controls, element } = mountSpiceControls();
    const base = createWorkout("hills", 20, 100);
    controls.update(base, "hills", "erg", false, false);
    expect(element("classic").disabled).toBe(false);
    expect(element("hot").disabled).toBe(false);
    expect(element("shuffle").disabled).toBe(true);
    const hot = spiceWorkout(base, "hills", 1, "hot");
    controls.restore(hot);
    controls.update(hot, "hills", "erg", false, false);
    expect(element("shuffle").disabled).toBe(false);
    expect(element("shuffle").hidden).toBe(false);
    for (const [workout, mode, control, locked, custom] of [
      [hot, "hills", "erg", true, false],
      [base, "hills", "erg", false, true],
      [base, "hills", "terrain", false, false],
      [createWorkout("free", 20, 100), "free", "erg", false, false],
    ] as const) {
      controls.update(workout, mode, control, locked, custom);
      expect(element("setting").hidden).toBe(!locked);
      expect(element("classic").disabled).toBe(true);
      expect(element("hot").disabled).toBe(true);
      expect(element("shuffle").disabled).toBe(true);
    }
    expect(controls.apply(base, "hills", "terrain")).toBe(base);
  });
});
