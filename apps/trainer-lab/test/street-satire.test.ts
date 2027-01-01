import { afterEach, expect, it, vi } from "vitest";
import { loadStreetSatire, saveStreetSatire } from "../src/services";
import { cities } from "../src/ui/circuit-map";
import { projection, roadside, type Paint } from "../src/ui/road";
import { streetProp, streetEffort, drawPaywall } from "../src/ui/street-satire";
import { localScenes } from "../src/ui/street-cities";
import { ads, rareSigns, reactions } from "../src/ui/street-ads";

afterEach(() => vi.unstubAllGlobals());
it("opts in locally and keeps working when storage is disabled", () => {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: data.get.bind(data), setItem: data.set.bind(data) });
  expect(loadStreetSatire()).toBe(false);
  expect(saveStreetSatire(true)).toBe(true);
  expect(loadStreetSatire()).toBe(true);
  expect(saveStreetSatire(false)).toBe(true);
  expect(loadStreetSatire()).toBe(false);
  vi.stubGlobal("localStorage", undefined);
  expect(loadStreetSatire()).toBe(false);
  expect(saveStreetSatire(true)).toBe(false);
});

it("keeps 75 standard, 20 character, four ad and one rare slot per 900 m", () => {
  expect(streetProp("Miami", -1, 1)).toBeUndefined();
  for (const city of cities) {
    expect(streetProp(city, 0, -1)).toBe(localScenes[city]);
    for (let block = 0; block < 2; block++) {
      const slots = Array.from({ length: 50 }, (_, i) =>
        [-1, 1].map((side) => streetProp(city, 50 * block + i, side)),
      ).flat();
      expect(slots.filter((x) => !x)).toHaveLength(75);
      expect(
        slots.filter((x) => x === localScenes[city] || (x && reactions.includes(x))),
      ).toHaveLength(20);
      for (const item of [...ads, ...reactions]) expect(slots).toContain(item);
      expect(slots.filter((x) => x && rareSigns.includes(x))).toEqual([rareSigns[block]]);
    }
  }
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
    let count = 0;
    const paint: Paint = (x, y, w, h, c) => {
      if (
        !Number.isFinite(x + y + w + h) ||
        w <= 0 ||
        h <= 0 ||
        !/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(c)
      )
        throw new Error([item.draw.name, x, y, w, h, c].join(" "));
      count++;
    };
    for (let i = -10; i < 100; i++) item.draw(paint, i / 20, i % 2 ? live : undefined);
    expect(count).toBeGreaterThan(1000);
  }
  const count = (enabled: boolean): number => {
    let calls = 0;
    roadside(
      () => {
        calls++;
      },
      projection("Miami", 0),
      "Miami",
      1,
      enabled ? live : undefined,
    );
    return calls;
  };
  expect(count(true)).not.toBe(count(false));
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
  expect(gate(113)).toBeGreaterThan(gate(130));
  expect(gate(130)).toBeGreaterThan(gate(130, true));
  expect(gate(130, true)).toBe(gate(130, false, streetEffort()));
  expect(gate(135)).toBe(gate(1035));
  expect(gate(139)).toBe(0);
});
