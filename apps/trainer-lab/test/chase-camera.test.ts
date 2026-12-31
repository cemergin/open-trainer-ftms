import { expect, it } from "vitest";
import { racingLine } from "../src/arcade";
import { cities } from "../src/ui/circuit-map";
import { projection, type Paint } from "../src/ui/road";
import { atmospheric } from "../src/ui/aerial-perspective";
import { balustrade, gateDistance, gateShadow, portal } from "../src/ui/track-architecture";
import { slice, sideWall } from "../src/ui/track-geometry";
import { railBird } from "../src/ui/course-birds";
import { racingShadow } from "../src/ui/racing-shadows";

it("keeps the rider near centre, the panorama covered and the camera stable under reduced motion", () => {
  for (const city of cities) {
    for (let m = 0; m <= 1000; m += 5) {
      const view = projection(city, m);
      const [x, y] = view.project(0, racingLine(m));
      if (
        Math.abs(x - 240) > 27 ||
        y !== 191 ||
        Math.abs(view.camera.skyline) >= 14 ||
        Math.abs(view.camera.quay) >= 32
      )
        throw new Error("Out of bounds in " + city);
    }
    expect(projection(city, 45, true).camera).toEqual({ lateral: 0, skyline: 0, quay: 0 });
  }
});

it("converges towards the horizon while keeping scenery and rider on the same depth plane", () => {
  const view = projection("Miami", 42);
  const still = projection("Miami", 42, true);
  const shift = (ahead: number): number =>
    Math.abs(slice(view, ahead).center - slice(still, ahead).center);
  expect(shift(0)).toBeGreaterThan(shift(10));
  expect(shift(10)).toBeGreaterThan(shift(60));
  expect(slice(view, 9.5).scale).toBeCloseTo(slice(view, 0).scale / 2);
  expect(Math.abs(view.camera.quay)).toBeGreaterThan(Math.abs(view.camera.skyline));
});

it("keeps positive projected faces through the arch, both curbs and steep descents", () => {
  const paint: Paint = (x, y, w, h, c) => {
    if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0 || !c)
      throw new Error("Invalid course geometry");
  };
  for (const city of cities) {
    for (const meters of [0, 3, 7.6, 10, 11.5, 13.5, 16, 49, 76, 125, 209.2, 414, 999]) {
      const view = projection(city, meters);
      const gate = gateDistance(meters);
      if (gate < 110) portal(atmospheric(paint, gate), view, gate);
      if (gate > -1.55 && gate < 110) gateShadow(paint, view, gate);
      balustrade(paint, view);
      racingShadow(paint, view, 0, racingLine(meters), 1);
      for (const side of [-1, 1]) {
        const item = view.track.props(city, 0, side);
        if (item) sideWall(paint, view, item, side, meters % 36);
      }
    }
  }
  expect(gateDistance(10)).toBe(0);
  expect(gateDistance(12)).toBe(-2);
  expect(gateDistance(16.1)).toBeCloseTo(193.9);
});

it("anchors the gull to a rail post and holds its wings still when motion is reduced", () => {
  function bird(meters: number, still = false): number[] {
    const strokes: number[] = [];
    railBird((x, y, w, h) => strokes.push(x, y, w, h), projection("Miami", meters), still);
    return strokes;
  }
  expect(bird(0)).toHaveLength(bird(3, true).length);
  expect(bird(3).length).toBeGreaterThan(bird(0).length);
  expect(bird(3)).toEqual(bird(3));
  expect(bird(29)).toEqual([]);
  expect(bird(72).length).toBeGreaterThan(0);
});
