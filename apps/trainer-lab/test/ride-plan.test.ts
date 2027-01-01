import { describe, expect, it } from "vitest";
import { extendWithSpin, referenceFor, rideOutcome, projectedDuration } from "../src/ride-plan";
import { summaryCopy } from "../src/ui/recap";
const steady = {
  name: "Steady ride · Hot mix 1",
  simulator: false,
  completed: true,
  controlMode: "erg" as const,
  referenceWatts: 90,
};
it("projects the active ride clock after skipping, extending and recovering", () => {
  expect(projectedDuration(null, 10, 10)).toBeNull();
  expect(projectedDuration(1800, 4, 300)).toBe(1504);
  expect(projectedDuration(1860, 60, 356)).toBe(1564);
  expect(projectedDuration(1800, 1504, 1800.0001)).toBe(1504);
});
describe("Ride summary", () => {
  const ride = { ...steady, seconds: 60.9, distanceKm: 0.5, averagePower: 90 };
  it("distinguishes open rides, partial workouts and skipped finishes", () => {
    const free = {
      ...ride,
      completed: false,
      openEnded: true,
      name: "Free ride",
      averagePower: null,
    };
    expect(summaryCopy(free, true, true)).toEqual({
      title: "Ride summary",
      detail: "Free ride · 01:00 · — W average · 0.50 km · Open-ended",
    });
    expect(summaryCopy({ ...ride, completed: false }, true, true).detail).toContain("Partial ride");
    expect(summaryCopy({ ...ride, workoutElapsed: 900 }, true, true).title).toBe(
      "Finished with skips",
    );
    expect(summaryCopy(ride, true, true).title).toBe("Workout complete");
  });
  it("identifies demos and never promises a failed save", () => {
    const demo = { ...ride, simulator: true };
    expect(summaryCopy(demo, true, true).title).toBe("Demo results");
    expect(summaryCopy(demo, false, true).detail).toContain("Simulator");
    expect(summaryCopy(ride, false, true).title).toBe("Your last saved ride");
    expect(summaryCopy(ride, false, false).title).not.toContain("saved");
  });
});
describe("Auto reference", () => {
  it("identifies a skipped finish and uses the last fully ridden reference", () => {
    const skipped = { ...steady, seconds: 490, workoutElapsed: 900 };
    expect(rideOutcome(skipped)).toBe("Finished with skips");
    expect(referenceFor("endurance", [skipped, { ...steady, referenceWatts: 80 }])).toBe(80);
    expect(rideOutcome({ ...skipped, completed: false })).toBe("Partial ride");
    expect(rideOutcome({ ...skipped, seconds: 900 })).toBe("Workout complete");
  });
  it("keeps the same reference after repeated full rides and ignores unrelated history", () => {
    expect(referenceFor("endurance", [steady])).toBe(90);
    expect(
      referenceFor("endurance", [
        { ...steady, simulator: true },
        { ...steady, completed: false },
        { ...steady, controlMode: "terrain" },
        { ...steady, name: "Recovery spin" },
      ]),
    ).toBe(100);
  });
  it("remembers a reduction and never raises the next preset above its default", () => {
    expect(referenceFor("endurance", [{ ...steady, intensity: 90 }])).toBe(80);
    expect(referenceFor("endurance", [{ ...steady, intensity: 150 }])).toBe(90);
    expect(referenceFor("endurance", [{ ...steady, referenceWatts: 350 }])).toBe(100);
  });
});

it("rejects a malformed empty plan before inserting an extension", () => {
  expect(() => extendWithSpin({ name: "Empty", steps: [], seconds: 0 }, 0, 300)).toThrow(
    "no steps",
  );
});
