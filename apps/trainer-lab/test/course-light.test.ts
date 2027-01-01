import { cyclist } from "../src/ui/cyclist";
import { material } from "../src/ui/rider-material";
import { defaultKit, palette } from "../src/rider-kit";
import { expect, it } from "vitest";
import { racingLine } from "../src/arcade";
import { cities } from "../src/ui/circuit-map";
import { caster, castShadow, riderShade, sunlight } from "../src/ui/course-light";
import { riderLight } from "../src/ui/lens-light";
import { projection, roadside, roads, type View } from "../src/ui/road";
import { prop, unitsPerMetre } from "../src/ui/scene-scale";

it("opens the lens at speed without changing player scale or reduced motion framing", () => {
  const view = (speed: number, still = false): View => projection("Miami", 38, still, speed);
  expect(view(40).project(0, 0.4)).toEqual(view(0).project(0, 0.4));
  expect(view(40).project(12, 0)[2]).toBeLessThan(view(0).project(12, 0)[2]);
  expect(view(40).project(-1, 0)[2]).toBeGreaterThan(view(0).project(-1, 0)[2]);
  expect(view(100).project(10, 0)).toEqual(view(40).project(10, 0));
  expect(view(40, true).project(10, 0)).toEqual(view(0, true).project(10, 0));
});

it("keeps foreground road rows on the same plane as the shadows at every speed", () => {
  for (const city of cities)
    for (const speed of [0, 20, 40]) {
      for (let m = 0; m < 200; m += 10) {
        const view = projection(city, m, false, speed);
        for (const y of [105, 149, 191, 207, 216]) {
          const [cx, scale, d] = view.row(y);
          const [x, ground] = view.project(d - m, 0);
          if (!(scale > 0 && Math.abs(cx - x) < 1e-6 && Math.abs(ground - y) < 1e-6))
            throw new Error("Lens mismatch in " + city);
        }
      }
    }
});

it("casts shorter shadows at night and projects a sprite away from the light", () => {
  const view = projection("Miami", 0);
  expect(sunlight(180, true).back).toBeLessThan(view.sun.back);
  expect(sunlight(180, true).lateral).toBeGreaterThan(0);
  const sign = prop((p) => p(-1, -8, 2, 8, "#101010"), 8, 2, 3);
  const object = caster(sign, 4, unitsPerMetre * 3.6);
  const marks: number[] = [];
  castShadow(
    (x, y, w, h) => {
      const [cx, s] = view.row(y + h / 2);
      marks.push((x + w / 2 - cx) / s / unitsPerMetre);
    },
    view,
    object,
  );
  expect(marks.length).toBeGreaterThan(10);
  expect(marks[0]).toBeCloseTo(3.6, 1);
  expect(marks.at(-1)).toBeLessThan(2);
  expect(caster(sign, 8, 0).mask).toBe(object.mask);
});

it("passes through the beam shadow from the tyres up and re-enters sunlight", () => {
  const shade = (m: number, h: number): number =>
    riderShade(projection("Miami", m), 0, racingLine(m), h);
  expect(shade(0, 1)).toBe(0);
  expect(shade(5.2, 0.2)).toBeGreaterThan(0);
  expect(shade(5.2, 0.2)).toBeLessThan(1);
  expect(shade(5.2, 1.6)).toBe(0);
  expect(shade(6.35, 1.12)).toBe(1);
  expect(shade(8, 1.12)).toBe(0);
  const colors: string[] = [];
  const paint = riderLight(
    (_x, _y, _w, _h, c) => colors.push(c),
    projection("Miami", 6.35),
    0,
    racingLine(6.35),
  );
  paint(240, 190, 1, 1, "#d6fa54");
  paint(240, 125, 1, 1, "#d6fa54");
  expect(colors[0]).toBe("#d6fa54");
  expect(colors[1]).not.toBe(colors[0]);
});

it("shares shade between road and rider and leaves no stale silhouettes on redraw", () => {
  const view = projection("Miami", 20.8);
  const marks: number[] = [];
  const draw = (): void =>
    roadside(
      (x, y, w, h, c) => {
        if (c === "#20133850") marks.push(x, y, w, h);
      },
      view,
      "Miami",
    );
  draw();
  const count = view.casters.length;
  const first = marks.splice(0);
  draw();
  expect(first.length).toBeGreaterThan(0);
  expect(marks).toEqual(first);
  expect(view.casters).toHaveLength(count);
  expect(view.casters.some((item) => item.height > 5)).toBe(true);
  const sign = prop((p) => p(-1, -8, 2, 8, "#101010"), 8, 2, 3);
  view.casters = [caster(sign, 0.43 + view.sun.back, 9 - view.sun.lateral * unitsPerMetre)];
  expect(riderShade(view, 0, 0)).toBe(1);
  expect(riderShade(view, 0, -1)).toBe(0);
});

it("keeps the light direction stable through camera pans", () => {
  for (const city of cities)
    expect(projection(city, 45).sun).toEqual(projection(city, 45, true).sun);
});

it("keeps skin tones and a dark kit distinct while highlights follow the light", () => {
  for (const skin of Object.values(palette("skin"))) {
    const kit = { ...defaultKit, jersey: "#34344f", skin, number: 88 };
    for (const side of [-1, 1] as const) {
      const cool = side === -1;
      const tones = material(skin, cool);
      const colors = new Set<string>();
      cyclist((_x, _y, _w, _h, c) => colors.add(c), 240, 191, 3.2, kit, 0, 1, 0, { side, cool });
      for (const pigment of [kit.jersey, skin, tones.glint, tones.shadow, tones.bounce])
        expect(colors.has(pigment)).toBe(true);
      expect(tones.glint).not.toEqual(tones.shadow);
    }
  }
});

it("swaps Alpine Glow helmet reflections with the sun while preserving the chosen kit", () => {
  for (const cool of [false, true]) {
    const cyan = cool ? "#3deffc" : "#64f4ff";
    const pink = cool ? "#ff51c8" : "#ff83ce";
    for (const side of [-1, 1] as const) {
      const kit = { ...defaultKit, skin: "#41241e", jersey: "#4967fa", pose: 51 };
      const pigments = new Set<string>();
      const helmetX = new Map<string, number>();
      cyclist(
        (x, y, _w, _h, c) => {
          pigments.add(c);
          if (y < 60) helmetX.set(c, x);
        },
        136,
        396,
        12,
        kit,
        0,
        1,
        0,
        { cool, side },
      );
      expect(helmetX.has(cyan) && helmetX.has(pink)).toBe(true);
      expect(Math.sign((helmetX.get(cyan) ?? 0) - (helmetX.get(pink) ?? 0))).toBe(side);
      for (const color of [kit.jersey, kit.skin, kit.helmet, kit.bike, kit.shorts])
        expect(pigments.has(color)).toBe(true);
    }
  }
});

it("casts the San Francisco drum shadow without the flames or airborne sparks", () => {
  const barrel = roads["San Francisco"].props("San Francisco", 0, -1);
  if (!barrel) throw new Error("Missing burn barrel");
  const { mask } = caster(barrel, 4, 0);
  expect(mask[Math.floor(mask.length * 0.25)]?.length).toBeGreaterThan(0);
  expect(mask.slice(Math.ceil(mask.length * 0.55)).every((row) => row.length === 0)).toBe(true);
});
