import { expect, it } from "vitest";
import { cornerLean, tyreContacts, wheelRotation } from "../src/ui/bike-motion";
import { cities } from "../src/ui/circuit-map";
import { bike, projectRider } from "../src/ui/rider-geometry";
import { projection, type Paint } from "../src/ui/road";
import { laneMark, surfaceFinish } from "../src/ui/road-finish";

it("leans into either turn at speed and stays upright at rest", () => {
  const right = projection("Miami", 0);
  const left = projection("Miami", 150);
  expect(cornerLean(right, 0, 0)).toBe(0);
  expect(cornerLean(right, 0, 16)).toBeGreaterThan(0);
  expect(cornerLean(right, 0, 32)).toBeGreaterThan(cornerLean(right, 0, 16));
  expect(cornerLean(left, 0, 32)).toBeLessThan(0);
  expect(cornerLean(right, 0, 100)).toBeLessThanOrEqual(0.115);
});

it("rotates once per wheel circumference independent of cadence", () => {
  const turn = (2 * Math.PI * bike.radius) / 1000;
  expect(wheelRotation(turn / 2)).toBeCloseTo(Math.PI);
  expect(wheelRotation(36.25 * turn)).toBeCloseTo(Math.PI / 2);
});

it("anchors the contact shadows at both wheels and reflects the tail light only on wet roads", () => {
  const [front, height] = projectRider([bike.wheelbase, 0]);
  for (const size of [0.6, 3.2]) {
    const patch = (wet: boolean): [number, number][] => {
      const marks: [number, number][] = [];
      tyreContacts((x, y, w, h) => marks.push([x + w / 2, y + h / 2]), 240, 197, size, wet);
      return marks;
    };
    const dry = patch(false);
    expect(dry.at(-2)?.[0]).toBeCloseTo(240);
    expect(dry.at(-1)?.[0]).toBeCloseTo(240 + (front * size) / 2);
    expect(dry.at(-1)?.[1]).toBeCloseTo(197 + ((height - 62) * size) / 2);
    expect(dry.some(([, y]) => y > 197 + size * 0.2)).toBe(false);
    expect(patch(true).some(([, y]) => y > 197 + size * 0.2)).toBe(true);
  }
});

it("keeps reflected light, aggregate and lane paint inside every course", () => {
  for (const city of cities) {
    for (const metres of [0, 65, 150, 200.5]) {
      const view = projection(city, metres);
      for (let y = 97; y < 216; y += 0.5) {
        const [x, s, d] = view.row(y + 0.25);
        const check: Paint = (u, _, w, h) => {
          if (!(w > 0 && h > 0 && u >= x - 182 * s && u + w <= x + 182 * s))
            throw new Error("Invalid finish in " + city);
        };
        surfaceFinish(check, view, x, y, s, d);
        for (const side of [-1, 1]) laneMark(check, x + (side * 182 * s) / 3, y, s, d);
      }
    }
  }
});
