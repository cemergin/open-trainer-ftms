import { musician } from "../src/ui/street-musician";
import { expect, it, vi } from "vitest";
import { corcovado } from "../src/ui/corcovado";
import { cities } from "../src/ui/circuit-map";
import { projection, roadside, type Paint } from "../src/ui/road";
import { firstCameoMeters, streetProp, streetEffort, drawPaywall } from "../src/ui/street-satire";
import { localScenes } from "../src/ui/street-cities";
import { ads, rareSigns, reactions } from "../src/ui/street-ads";

it("automatically places one encounter per 16 roadside slots, with normal scenery at the start", () => {
  expect(streetProp("Miami", -1, 1)).toBeUndefined();
  for (const city of cities) {
    expect(streetProp(city, 0, -1)).toBeUndefined();
    expect(streetProp(city, 5, -1)).toBe(localScenes[city]);
    for (let block = 0; block < 2; block++) {
      const slots = Array.from({ length: 128 }, (_, i) =>
        [-1, 1].map((side) => streetProp(city, 128 * block + i, side)),
      ).flat();
      expect(slots.filter(Boolean)).toHaveLength(16);
      expect(slots.filter((x) => x === localScenes[city])).toHaveLength(8);
      for (const item of [...ads, ...reactions]) expect(slots).toContain(item);
      expect(slots.filter((x) => x && rareSigns.includes(x))).toEqual([rareSigns[block]]);
    }
  }
});

it("includes local cameos without preferences or live sensor input", () => {
  const draw = vi.spyOn(localScenes.Miami, "draw");
  try {
    roadside(() => undefined, projection("Miami", firstCameoMeters), "Miami");
    expect(draw).toHaveBeenCalled();
  } finally {
    draw.mockRestore();
  }
});

it("keeps the Rio monument above its pedestal in the skyline grid", () => {
  const colors = new Set<string>();
  const arms = new Set<number>();
  corcovado((x, y, w, h, c) => {
    if (x < 105 || x + w > 151 || y < 0 || y + h > 47 || w <= 0 || h <= 0)
      throw new Error([x, y, w, h].join());
    colors.add(c);
    if (y === 14) arms.add(x);
  });
  expect(colors.size).toBeGreaterThan(5);
  expect(Math.min(...arms)).toBeLessThan(113);
  expect(Math.max(...arms)).toBeGreaterThan(142);
});

it("uses live cadence, falls back to watts and distinguishes coasting from missing cadence", () => {
  expect(streetEffort().sprint).toBe(false);
  expect(streetEffort(0, 300, 300)).toMatchObject({ sprint: false, onTarget: false });
  expect(streetEffort(105, 160, 160)).toMatchObject({ sprint: true, onTarget: true });
  expect(streetEffort(undefined, 310, 220)).toMatchObject({ sprint: true, onTarget: false });
  expect(streetEffort(90, 140, 140)).toMatchObject({ sprint: false, onTarget: true });
});

const live = streetEffort(105, 200, 200, 0.7);
it("renders every scene in motion with valid pixels", () => {
  for (const item of [...Object.values(localScenes), ...ads, ...rareSigns, ...reactions]) {
    const colors = new Set<string>();
    let count = 0;
    const paint: Paint = (x, y, w, h, c) => {
      if (
        !Number.isFinite(x + y + w + h) ||
        w <= 0 ||
        h <= 0 ||
        !/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(c)
      )
        throw new Error([item.draw.name, x, y, w, h, c].join(" "));
      colors.add(c);
      count++;
    };
    for (let i = -10; i < 100; i++) item.draw(paint, i / 20, i % 2 ? live : undefined);
    expect(colors.size, item.draw.name).toBeGreaterThan(10);
    expect(count).toBeGreaterThan(1000);
  }
});

it("opens the paywall on approach and suppresses sparks during coasting or reduced motion", () => {
  function gate(m: number, still = false, effort = live): number {
    let calls = 0;
    drawPaywall(
      () => {
        calls++;
      },
      projection("Tokyo", m),
      effort,
      still,
    );
    return calls;
  }
  expect(gate(0)).toBe(0);
  expect(gate(513)).toBeGreaterThan(gate(530));
  expect(gate(530)).toBeGreaterThan(gate(530, true));
  expect(gate(530, true)).toBe(gate(530, false, streetEffort()));
  expect(gate(535)).toBe(gate(4535));
  expect(gate(1435)).toBe(0);
  expect(gate(539)).toBe(0);
});

it("moves the pick with cadence while keeping the neck and tuners steady", () => {
  function stroke(beat: number): { neck: string[]; pick: number[] } {
    const neck: string[] = [],
      pick: number[] = [];
    musician(
      (x, y, w, h, color) => {
        if (x > 5 && y > -24 && y < -12) neck.push([x, y, w, h, color].join());
        if (color === "#76f7fb" && y > -20) pick.push(y);
      },
      0,
      streetEffort(90, 160, 160, beat),
    );
    return { neck, pick };
  }
  const up = stroke(-1),
    down = stroke(1);
  expect(up.neck.length).toBeGreaterThan(30);
  expect(up.neck).toEqual(down.neck);
  expect(up.pick).toHaveLength(1);
  expect(up.pick).not.toEqual(down.pick);
});
