import { describe, expect, it } from "vitest";
import { EffortGrace, inPocket, pocketTolerance } from "../src/effort";

describe("Power pocket", () => {
  it("uses five percent with a eight watt floor and includes the boundary", () => {
    expect(pocketTolerance(60)).toBe(8);
    expect(inPocket(97, 105)).toBe(true);
    expect(inPocket(113, 105)).toBe(true);
    expect(inPocket(96, 105)).toBe(false);
    expect(inPocket(105, 100)).toBe(true);
    expect(inPocket(189, 200)).toBe(false);
    expect(inPocket(190, 200)).toBe(true);
    expect(inPocket(0, 0)).toBe(false);
    expect(inPocket(null, 100)).toBe(false);
  });

  it("allows five active seconds for large rises and falls, even across a pause", () => {
    const grace = new EffortGrace();
    expect(grace.update(0.25, 100)).toBe(false);
    expect(grace.update(1, 110)).toBe(false);
    expect(grace.update(2, 150)).toBe(true);
    expect(grace.update(6.99, 150)).toBe(true);
    expect(grace.update(6.99, 150)).toBe(true);
    expect(grace.update(7, 150)).toBe(false);
    expect(grace.update(8, 90)).toBe(true);
    expect(grace.update(9, 0)).toBe(false);
    expect(grace.update(10, 100)).toBe(false);
  });

  it("does not renew a grace period during a gradual ramp", () => {
    const grace = new EffortGrace();
    grace.update(1, 80);
    grace.update(2, 120);
    for (let i = 1; i <= 6; i++) expect(grace.update(2 + i, 120 + i * 5)).toBe(i < 5);
  });
});
