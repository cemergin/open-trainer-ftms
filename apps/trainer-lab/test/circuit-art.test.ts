import { afterEach, expect, it, vi } from "vitest";
import { bike, projectRider } from "../src/ui/rider-geometry";
import { cyclist } from "../src/ui/cyclist";
import { defaultKit } from "../src/rider-kit";
import { createScene } from "../src/ui/circuit-art";
import { projection, roads } from "../src/ui/road";
import { cities } from "../src/ui/circuit-map";

afterEach(() => vi.unstubAllGlobals());

function scene(): {
  render: ReturnType<typeof createScene>;
  colors: Set<string>;
  foreground: Set<string>;
  cache: ReturnType<typeof vi.fn>;
  restore: ReturnType<typeof vi.fn>;
} {
  const scale = vi.fn();
  const cache = vi.fn();
  const restore = vi.fn();
  const colors = new Set<string>();
  const foreground = new Set<string>();
  const ctx = {
    scale,
    fillStyle: "",
    createRadialGradient: () => ({ addColorStop: vi.fn() }),
    createLinearGradient: () => ({ addColorStop: vi.fn() }),
    fillRect(x: number, y: number, w: number, h: number) {
      if (![x, y, w, h].every(Number.isFinite)) throw new Error("Invalid pixel");
      if (y < 97) colors.add(ctx.fillStyle);
      else if (typeof ctx.fillStyle === "string") foreground.add(ctx.fillStyle);
    },
    drawImage: restore,
    save: vi.fn(),
    restore: vi.fn(),
  };
  vi.stubGlobal("document", {
    createElement: () => ({ getContext: () => ({ drawImage: cache }) }),
  });
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  const render = createScene(canvas as unknown as HTMLCanvasElement);
  expect(canvas).toMatchObject({ width: 1920, height: 864 });
  expect(scale).toHaveBeenCalledWith(4, 4);
  return { render, colors, foreground, cache, restore };
}

it("paints every skyline and restores the cached scenery at four times logical resolution", () => {
  const { render, colors, cache, restore } = scene();
  const snapshots = new Set<string>();
  for (const city of cities) {
    colors.clear();
    const frame = {
      city,
      meters: 0,
      elapsed: 0,
      phase: 0,
      kit: defaultKit,
      still: true,
      boost: false,
    };
    render(frame);
    expect(colors.size).toBeGreaterThan(6);
    snapshots.add([...colors].join(","));
    render({ ...frame, still: false, elapsed: 12, meters: 54, boost: true, pickupAge: 0.25 });
  }
  expect(snapshots.size).toBe(cities.length);
  expect(cache).toHaveBeenCalledTimes(cities.length);
  // The initial frame also uses the overscanned cache to avoid a zoom
  // discontinuity on the second frame after switching cities.
  expect(restore).toHaveBeenCalledTimes(2 * cities.length);
});

it("repaints every custom rider color independently of the cached skyline", () => {
  const { render, foreground, cache } = scene();
  const frame = {
    city: "Miami" as const,
    meters: 0,
    elapsed: 0,
    phase: 0,
    still: true,
    boost: false,
  };
  const kit = {
    bike: "#a30001",
    jersey: "#a30002",
    shorts: "#a30003",
    skin: "#a30004",
    helmet: "#a30005",
  };
  render({ ...frame, kit: { ...kit, number: 83 } });
  for (const color of Object.values(kit)) expect(foreground.has(color)).toBe(true);
  foreground.clear();
  render({ ...frame, kit: defaultKit });
  for (const color of Object.values(kit)) expect(foreground.has(color)).toBe(false);
  expect(cache).toHaveBeenCalledTimes(1);
});

it("keeps scenery and riders on the road over every rise and bend", () => {
  expect(new Set(cities.map((city) => roads[city].road)).size).toBe(cities.length);
  for (const city of cities) {
    for (const meters of [0, 25, 120, 370, 999]) {
      const view = projection(city, meters);
      for (const ahead of [0, 4, 12, 28]) {
        const [x, y] = view.project(ahead, 0);
        const [center, , d] = view.row(y);
        expect(center).toBeCloseTo(x);
        expect(d).toBeCloseTo(meters + ahead);
      }
    }
  }
});

it("keeps the rear tyre grounded and the rider inside the preview through the pedal stroke", () => {
  const shoeHeights = new Set<number>();
  for (let step = 0; step < 16; step++) {
    const angle = (step * Math.PI) / 8;
    let bottom = 0;
    let toe = 0;
    let left = 224;
    let right = 0;
    let top = 284;
    cyclist(
      (x, y, w, h, color) => {
        left = Math.min(x, left);
        right = Math.max(x + w, right);
        top = Math.min(y, top);
        bottom = Math.max(y + h, bottom);
        if (color === "#ff385e" && x > 96) toe = Math.max(toe, y);
      },
      80,
      266,
      8,
      defaultKit,
      Math.sin(angle),
      Math.cos(angle),
    );
    expect(bottom).toBe(266);
    expect(top).toBeGreaterThan(0);
    expect(left).toBeGreaterThan(0);
    expect(right).toBeLessThan(224);
    shoeHeights.add(Math.round(toe));
  }
  expect(shoeHeights.size).toBeGreaterThan(8);
});

it("keeps the close-up helmet narrower than the shoulders and joins the neck to the jersey", () => {
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    let left = Infinity,
      right = -Infinity;
    const neck = new Set<number>();
    cyclist(
      (x, y, w, h) => {
        if (y < 66) {
          left = Math.min(x, left);
          right = Math.max(x + w, right);
        }
        if (x <= 181 && x + w > 181) {
          for (let j = Math.ceil(y); j < y + h; j++) neck.add(j);
        }
      },
      136,
      396,
      12,
      defaultKit,
      Math.sin(angle),
      Math.cos(angle),
    );
    // Keep the rightward head lean within the width of the neck.
    const sway = 0.72 * Math.sin(angle) - 0.26 * Math.cos(angle);
    const shoulderCentre = 136 + 6 * (6.3 + sway);
    const lean = (left + right) / 2 - shoulderCentre;
    expect(lean).toBeGreaterThan(5);
    expect(lean).toBeLessThan(12);
    expect(right - left).toBeLessThan(67);
    expect(right - left).toBeGreaterThan(63);
    for (let j = 53; j <= 84; j++) expect(neck.has(j)).toBe(true);
  }
});

it("wraps the jersey hem continuously around both hips through all eight poses", () => {
  const slopes: number[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    // Sample the bottom of the jersey between its side seams at 6x.
    const saddle = 396 + (projectRider(bike.saddle)[1] - 62) * 6;
    const hem = new Map<number, number>();
    cyclist(
      (x, y, w, h, c) => {
        if (y < saddle - 23 || y > saddle - 7 || y + h < saddle - 10 || c !== "#100e29") return;
        for (let u = Math.round(x); u < Math.round(x + w); u++) {
          hem.set(u, y);
        }
      },
      136,
      396,
      12,
      defaultKit,
      Math.sin(angle),
      Math.cos(angle),
    );
    const height = (x: number): number => {
      const y = hem.get(x);
      if (y === undefined) throw new Error(`Gap at ${x} in pose ${i}`);
      return y;
    };
    for (let x = 119; x <= 185; x++) expect(Math.abs(height(x) - height(x - 1))).toBeLessThan(3);
    expect(height(152)).toBeGreaterThan(Math.max(height(118), height(185)) + 3);
    slopes.push(height(185) - height(118));
  }
  expect(Math.min(...slopes)).toBeLessThan(0);
  expect(Math.max(...slopes)).toBeGreaterThan(0);
});

it("only draws speed strokes during a moving boost", () => {
  const { render, foreground } = scene();
  const frame = {
    city: "Miami" as const,
    meters: 112,
    elapsed: 16,
    phase: 0,
    kit: defaultKit,
    still: false,
    speedKph: 28,
    boost: true,
  };
  function hasStreaks(changes: Partial<typeof frame>): boolean {
    foreground.clear();
    render({ ...frame, ...changes });
    return [...foreground].some((c) => c.startsWith("#c3fbff"));
  }
  expect(hasStreaks({})).toBe(true);
  expect(hasStreaks({ still: true })).toBe(false);
  expect(hasStreaks({ boost: false })).toBe(false);
  expect(hasStreaks({ speedKph: 0 })).toBe(false);
});

it("renders 51 distinct silhouettes and kits inside the rider editor at eight crank angles", () => {
  const prints = new Set<string>();
  for (let pose = 1; pose <= 51; pose++) {
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      let top = Infinity,
        bottom = 0,
        left = Infinity,
        right = 0;
      const marks: string[] = [];
      cyclist(
        (x, y, w, h, c) => {
          if (!(w > 0 && h > 0)) throw new Error("Empty mark on rider " + String(pose));
          left = Math.min(x, left);
          right = Math.max(x + w, right);
          top = Math.min(y, top);
          bottom = Math.max(y + h, bottom);
          if (!i && y < 110) marks.push([Math.round(x), Math.round(y), c].join(","));
        },
        90,
        261,
        8,
        { ...defaultKit, pose },
        Math.sin(angle),
        Math.cos(angle),
      );
      expect(top, "Crown of " + String(pose)).toBeGreaterThan(0);
      expect(left).toBeGreaterThan(0);
      expect(right).toBeLessThan(224);
      expect(Math.abs(bottom - 261)).toBeLessThan(1);
      if (!i) prints.add(marks.join(";"));
    }
  }
  expect(prints.size).toBe(51);
});

it("keeps Tokyo Tower in the skyline cache and only animates its lights in motion", () => {
  const { render, colors, cache } = scene();
  const frame = {
    city: "Tokyo" as const,
    meters: 12,
    elapsed: 1,
    kit: defaultKit,
    still: true,
    phase: 0,
    boost: false,
  };
  render(frame);
  expect(colors.has("#ff2426")).toBe(true);
  expect(colors.has("#ff371f36")).toBe(false);
  colors.clear();
  render({ ...frame, still: false });
  expect(cache).toHaveBeenCalledTimes(1);
  expect(colors.has("#ff371f36")).toBe(true);
  expect(colors.has("#ff4627bb")).toBe(true);
  colors.clear();
  render({ ...frame, city: "Paris", still: false });
  expect(colors.has("#ff2426")).toBe(false);
  expect(colors.has("#ff371f36")).toBe(false);
});
