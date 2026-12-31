import { it, expect } from "vitest";
import { FrameClock } from "../src/ui/animation";

it.each([30, 60, 120])("interpolates a steady course without surges at %i fps", (fps) => {
  const clock = new FrameClock();
  let last = 0;
  for (let i = 0; i < fps * 4; i++) {
    const target = Math.floor((i * 4) / fps) * 1.75;
    const next = clock.sample(target, 0.25, 1 / fps);
    expect(next).toBeLessThanOrEqual(target);
    expect(next).toBeGreaterThanOrEqual(last);
    if (i > fps) expect(Math.abs((next - last) * fps - 7)).toBeLessThan(0.001);
    last = next;
  }
});

it("freezes, seeks and recovers without extrapolating", () => {
  const clock = new FrameClock();
  expect(clock.sample(500, 65, 0.05)).toBe(500);
  expect(clock.sample(502, 0.25, 0.125)).toBe(501);
  expect(clock.settle(502)).toBe(502);
  expect(clock.sample(502, 0.25, 1)).toBe(502);
  expect(clock.sample(0, 0, 0)).toBe(0);
});
