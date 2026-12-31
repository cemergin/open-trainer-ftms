import { expect, it } from "vitest";
import { cities } from "../src/ui/circuit-map";
import { riderHalo } from "../src/ui/rider-halo";
import { bike, projectRider } from "../src/ui/rider-geometry";
import { projection, roads } from "../src/ui/road";
import { cameraDepth, crownHeight, riderScale, unitsPerMetre } from "../src/ui/scene-scale";

it("projects the camera, bike and trees from a consistent metre scale", () => {
  const tree = roads.Miami.props("Miami", 0, -1);
  if (!tree) throw new Error("Missing palm");
  for (const ahead of [0, 6, 24, 60]) {
    const [, , scale] = projection("Miami", 0).project(ahead, 0);
    const depth = scale / cameraDepth;
    const tyreRadius =
      ((projectRider([0, 0])[1] - projectRider(bike.axle)[1]) * scale * riderScale) / 2;
    expect(tyreRadius).toBeCloseTo((depth * unitsPerMetre * bike.radius) / 1000);
    expect((tree.height * depth) / (scale * crownHeight)).toBeCloseTo(3.11, 1);
  }
});

it("keeps all city art within its projected verge footprint through a wind cycle", () => {
  for (const city of cities) {
    for (let index = 0; index < 6; index++) {
      const item = roads[city].props(city, index, -1);
      if (!item) throw new Error("Missing " + city);
      let top = 0,
        halfWidth = 0;
      for (const time of [0, 1, 2, 3, 4]) {
        item.draw((x, y, w, h) => {
          if (!(w > 0 && h > 0)) throw new Error("Invalid stroke in " + city);
          top = Math.max(top, -y * item.unit);
          halfWidth = Math.max(halfWidth, Math.abs(x) * item.unit, Math.abs(x + w) * item.unit);
        }, time);
      }
      expect.soft(halfWidth, city).toBeLessThanOrEqual(item.width / 2 + 0.001);
      expect.soft(top / item.height, city).toBeGreaterThan(0.91);
      expect.soft(top / item.height, city).toBeLessThan(1.05);
    }
  }
});

it("leaves the rider ring on the pavement and both tyres inside it", () => {
  const size = cameraDepth * riderScale;
  for (const time of [0, 0.6, 1.8]) {
    let left = Infinity,
      right = -Infinity,
      top = Infinity,
      bottom = -Infinity;
    riderHalo(
      (x, y, w, h, c) => {
        expect(x + w).toBeLessThan(182 - 119 * 0.68);
        expect(y + h).toBeLessThan(216);
        if (c !== "#d6fa54") return;
        left = Math.min(left, x);
        right = Math.max(right, x + w);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y + h);
      },
      0,
      197,
      size,
      time,
    );
    expect(left).toBeLessThan(0);
    expect(right).toBeGreaterThan((projectRider(bike.front)[0] * size) / 2);
    expect(top).toBeLessThan(197 + ((projectRider([bike.wheelbase, 0])[1] - 62) * size) / 2);
    expect(bottom).toBeGreaterThan(197);
  }
});

it("animates marquee bulbs, fabric, steam, lanterns and snowy firs reproducibly at ride time", () => {
  const samples = [
    ["Los Angeles", 0],
    ["Sydney", 2],
    ["Paris", 1],
    ["Singapore", 2],
    ["Moscow", 1],
  ] as const;
  for (const [city, index] of samples) {
    const item = roads[city].props(city, index, -1);
    if (!item) throw new Error("Missing " + city);
    const render = (time: number): unknown[] => {
      const pixels: unknown[] = [];
      item.draw((...stroke) => pixels.push(stroke), time);
      return pixels;
    };
    const still = render(0);
    expect(render(1), city).not.toEqual(still);
    expect(render(0), city).toEqual(still);
  }
});

it("keeps the Moscow fir rooted while its crown sways through a gust", () => {
  const fir = roads.Moscow.props("Moscow", 1, -1);
  if (!fir) throw new Error("Missing Moscow fir");
  const roots = new Set<string>();
  const crowns: number[] = [];
  for (let frame = -40; frame <= 100; frame++) {
    let top = 0,
      tip = 0;
    const base: number[] = [];
    fir.draw((x, y, w, h) => {
      if (y + h >= 0) base.push(x, w);
      if (y < top) {
        top = y;
        tip = x + w / 2;
      }
    }, frame / 10);
    roots.add(base.join(","));
    crowns.push(tip);
  }
  expect(roots.size).toBe(1);
  expect(roots.has("")).toBe(false);
  expect(Math.max(...crowns) - Math.min(...crowns)).toBeGreaterThan(2);
});
