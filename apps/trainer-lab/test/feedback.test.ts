import { describe, expect, it } from "vitest";
import { powerFeedback } from "../src/ui/feedback";

describe("power guidance", () => {
  it("does not celebrate missing, stale, paused or invalid readings", () => {
    for (const feedback of [
      powerFeedback(undefined, 100, true),
      powerFeedback(NaN, 100, true),
      powerFeedback(100, NaN, true),
      powerFeedback(100, 100, false),
      powerFeedback(0, 0, true),
    ])
      expect(feedback).toMatchObject({ band: "waiting", position: null });
  });
  it("uses an eight-watt or five-percent pocket, whichever is larger", () => {
    expect(powerFeedback(52, 60, true).band).toBe("pocket");
    expect(powerFeedback(51, 60, true).band).toBe("below");
    expect(powerFeedback(315, 300, true).band).toBe("pocket");
    expect(powerFeedback(316, 300, true).band).toBe("above");
  });
  it("clamps the pointer and includes a directional watt difference", () => {
    expect(powerFeedback(0, 100, true)).toMatchObject({ band: "below", position: 0 });
    expect(powerFeedback(500, 100, true)).toMatchObject({ band: "above", position: 100 });
    expect(powerFeedback(80, 100, true).guidance).toContain("20 W below");
  });
  it("keeps the pointer inside the green pocket at both tolerance boundaries", () => {
    for (const target of [25, 60, 100, 300]) {
      const tolerance = Math.max(8, target * 0.05);
      expect(powerFeedback(target - tolerance, target, true)).toMatchObject({
        band: "pocket",
        position: 45,
      });
      expect(powerFeedback(target + tolerance, target, true)).toMatchObject({
        band: "pocket",
        position: 55,
      });
    }
  });
});

it("avoids asking the rider to chase ERG lag", () => {
  expect(powerFeedback(90, 160, true, true)).toMatchObject({
    band: "waiting",
    label: "ERG settling",
    position: 6.25,
  });
  expect(powerFeedback(160, 160, true, true).band).toBe("waiting");
  expect(powerFeedback(undefined, 160, true, true).label).toBe("Waiting for power");
});
