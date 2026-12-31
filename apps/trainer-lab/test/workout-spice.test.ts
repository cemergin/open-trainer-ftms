import { afterEach, describe, expect, it, vi } from "vitest";
import { createWorkout, currentStep, type SpiceLevel, type WorkoutMode } from "../src/workout";
import { profileFromWorkout, workoutFromProfile } from "../src/workout-profile";
import { SPICE_LEVEL_LABELS, spiceWorkout } from "../src/workout-spice";
import { mountWorkoutSpice } from "../src/ui/workout-spice";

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

describe("preset workout variations", () => {
  it.each([10, 12, 15, 20, 30])("ramps short and long efforts over %i minutes", (minutes) => {
    const bookend = Math.min(300, (minutes * 60 - 300) / 2);
    for (const mode of ["city", "intervals", "hills", "tempo", "mountain"] as const) {
      const base = createWorkout(mode, minutes, 100);
      const mixes = levels.map((level) => spiceWorkout(base, mode, 42, level));
      for (const workout of [base, ...mixes]) {
        expect(workout.steps[0]).toMatchObject({ seconds: bookend, watts: 50, endWatts: 80 });
        expect(currentStep(workout, bookend / 2).step.watts).toBe(65);
        expect(workout.steps.at(-1)).toMatchObject({ seconds: bookend, watts: 60, endWatts: 40 });
        expect(currentStep(workout, minutes * 60 - bookend / 2).step.watts).toBe(50);
        expect(workout.steps.reduce((sum, s) => sum + s.seconds, 0)).toBeCloseTo(minutes * 60);
        if (mode === "city" || mode === "intervals") {
          const first = currentStep(workout, bookend).step;
          expect(first.watts).toBe(80);
          expect(first.endWatts).toBeGreaterThan(first.watts);
          expect(workout.steps.at(-2)?.endWatts).toBe(60);
        }
      }
    }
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
      const main = workout.steps.slice(1, -1);
      expect(main.length % 2).toBe(0);
      for (let i = 0; i < main.length; i += 2) {
        const straight = main[i];
        const bend = main[i + 1];
        if (!straight || !bend) throw new Error("Expected a straight followed by a bend.");
        expect(straight.effort).toBe("hard");
        expect(straight.seconds).toBeGreaterThanOrEqual(20);
        expect(straight.seconds).toBeLessThanOrEqual(30);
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
            const main = workout.steps.slice(1, -1);
            expect(main.length).toBeLessThanOrEqual(12);
            for (const step of main) {
              expect(Number.isInteger(step.seconds)).toBe(true);
              expect(step.seconds).toBeGreaterThanOrEqual(20 - 1e-6);
              for (const target of [step.watts, step.endWatts ?? step.watts]) {
                expect(target).toBeGreaterThanOrEqual(0);
                expect(target).toBeLessThanOrEqual(peak);
              }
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

  it.each(levels)(
    "keeps %s recovery gentle and endurance close to its original target",
    (level) => {
      for (const mode of ["recovery", "endurance"] as const) {
        const base = createWorkout(mode, 15, 100);
        const target = base.steps[1]?.watts ?? 0;
        for (const variation of variations) {
          const main = spiceWorkout(base, mode, variation, level).steps.slice(1, -1);
          for (const step of main) {
            expect(step.effort).toBe(mode === "recovery" ? "easy" : "steady");
            for (const watts of [step.watts, step.endWatts ?? step.watts]) {
              expect(watts).toBeGreaterThanOrEqual(target * (mode === "recovery" ? 0.88 : 0.83));
              expect(watts).toBeLessThanOrEqual(mode === "recovery" ? target - 1 : target);
            }
            if (mode === "recovery")
              expect(Math.abs(step.watts - (step.endWatts ?? step.watts))).toBeLessThanOrEqual(
                target * 0.1,
              );
          }
        }
      }
    },
  );

  it.each(levels)("retains five alternating %s efforts and recoveries", (level) => {
    for (const variation of variations) {
      const main = spiceWorkout(
        createWorkout("intervals", 10, 100),
        "intervals",
        variation,
        level,
      ).steps.slice(1, -1);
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
      const hills = spiceWorkout(
        createWorkout("hills", 30, 100),
        "hills",
        variation,
        level,
      ).steps.slice(1, -1);
      expect(hills.filter((step) => step.name.startsWith("Peak"))).toHaveLength(3);
      expect(hills.filter((step) => step.name.startsWith("Valley"))).toHaveLength(3);
      const mountain = spiceWorkout(
        createWorkout("mountain", 30, 100),
        "mountain",
        variation,
        level,
      ).steps.slice(1, -1);
      for (const [index, step] of mountain.entries()) {
        expect(step.endWatts).toBeDefined();
        expect(Math.sign((step.endWatts ?? 0) - step.watts)).toBe(index < 4 ? 1 : -1);
        if (index > 0) expect(step.watts).toBe(mountain[index - 1]?.endWatts);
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
          const main = spiceWorkout(base, mode, variation, level).steps.slice(1, -1);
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

  it("matches the expected Spicy seed output when the level is omitted", () => {
    const originals = {
      recovery: [
        [100, 64, 63],
        [91, 63, 64],
        [94, 64, 63],
        [114, 63, 64],
        [113, 64, 69],
        [103, 69, 66],
        [101, 66, 68],
        [84, 68, 64],
      ],
      endurance: [
        [100, 90, 87],
        [91, 87, 89],
        [94, 89, 86],
        [114, 86, 88],
        [113, 88, 100],
        [103, 100, 93],
        [101, 93, 98],
        [84, 98, 87],
      ],
      intervals: [
        [63, 80, 118],
        [49, 57, 58],
        [70, 111, 118],
        [61, 62, 61],
        [63, 113, 124],
        [72, 56, 56],
        [62, 116, 124],
        [55, 56, 59],
        [52, 116, 124],
        [53, 61, 60],
      ],
      hills: [
        [43, 60, 84],
        [46, 84, 119],
        [40, 119, 60],
        [47, 60, 60],
        [54, 59, 93],
        [48, 93, 125],
        [50, 125, 59],
        [54, 59, 59],
        [55, 63, 84],
        [55, 84, 112],
        [54, 112, 63],
        [54, 63, 60],
      ],
      mountain: [
        [99, 76, 84],
        [94, 84, 98],
        [81, 98, 107],
        [86, 107, 117],
        [70, 117, 106],
        [63, 106, 93],
        [51, 93, 76],
        [56, 76, 60],
      ],
      tempo: [
        [68, 88, 87],
        [53, 93, 92],
        [77, 98, 96],
        [66, 107, 108],
        [69, 108, 110],
        [79, 103, 101],
        [68, 102, 103],
        [59, 95, 95],
        [61, 95, 97],
      ],
    };
    for (const mode of modes) {
      const base = createWorkout(mode, 20, 100);
      const workout = spiceWorkout(base, mode, 42);
      expect(workout).toEqual(spiceWorkout(base, mode, 42, "spicy"));
      expect(
        workout.steps
          .slice(1, -1)
          .map(({ seconds, watts, endWatts }) => [seconds, watts, endWatts]),
      ).toEqual(originals[mode]);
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
      "spice-toggle",
      "spice-level",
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
    element("level").value = "hot";
    element("level").dispatchEvent(new Event("change"));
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
    expect(element("level").value).toBe("classic");
    expect(element("toggle").checked).toBe(false);
    element("level").value = "mild";
    element("level").dispatchEvent(new Event("change"));
    expect(controls.apply(intervals, "intervals", "erg").spice).toEqual({
      mode: "intervals",
      variation: 1,
      level: "mild",
    });

    setMode("hills");
    const hot = controls.apply(hills, "hills", "erg");
    controls.update(hot, "hills", "erg", false, false);
    expect(element("level").value).toBe("hot");
    expect(element("setting").dataset.level).toBe("hot");
    expect(element("index").textContent).toBe("Hot mix 2");
    element("level").value = "classic";
    element("level").dispatchEvent(new Event("change"));
    expect(controls.apply(hills, "hills", "erg")).toBe(hills);
    element("level").value = "hot";
    element("level").dispatchEvent(new Event("change"));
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
    expect(element("level").value).toBe(level ?? "spicy");
  });

  it("locks the selector with the toggle and only shuffles active mixes", () => {
    const { controls, element } = mountSpiceControls();
    const base = createWorkout("hills", 20, 100);
    controls.update(base, "hills", "erg", false, false);
    expect(element("toggle").disabled).toBe(false);
    expect(element("level").disabled).toBe(false);
    expect(element("shuffle").disabled).toBe(true);
    const hot = spiceWorkout(base, "hills", 1, "hot");
    controls.restore(hot);
    controls.update(hot, "hills", "erg", false, false);
    expect(element("shuffle").disabled).toBe(false);
    for (const [workout, mode, control, locked, custom] of [
      [hot, "hills", "erg", true, false],
      [base, "hills", "erg", false, true],
      [base, "hills", "terrain", false, false],
      [createWorkout("free", 20, 100), "free", "erg", false, false],
    ] as const) {
      controls.update(workout, mode, control, locked, custom);
      expect(element("toggle").disabled).toBe(true);
      expect(element("level").disabled).toBe(true);
      expect(element("shuffle").disabled).toBe(true);
    }
    expect(controls.apply(base, "hills", "terrain")).toBe(base);
  });
});
