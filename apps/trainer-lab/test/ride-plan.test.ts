import { describe, expect, it } from "vitest";
import { referenceFor } from "../src/ride-plan";
const steady = {
  name: "Steady ride · Hot mix 1",
  simulator: false,
  completed: true,
  controlMode: "erg" as const,
  referenceWatts: 90,
};
describe("Auto reference", () => {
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
