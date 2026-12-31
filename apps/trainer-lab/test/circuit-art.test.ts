import { afterEach, expect, it, vi } from "vitest";
import { createScene } from "../src/ui/circuit-art";
import { cities } from "../src/ui/circuit-map";

afterEach(() => vi.unstubAllGlobals());

it("paints every skyline and restores the cached scenery at double resolution", () => {
  const snapshots = new Set<string>();
  const scale = vi.fn();
  const cache = vi.fn();
  const restore = vi.fn();
  const colors = new Set<string>();
  const ctx = {
    scale,
    fillStyle: "",
    createLinearGradient: () => ({ addColorStop: vi.fn() }),
    fillRect(x: number, y: number, w: number, h: number) {
      if (![x, y, w, h].every(Number.isFinite)) throw new Error("Invalid pixel");
      if (y < 97) colors.add(ctx.fillStyle);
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
  expect(canvas).toMatchObject({ width: 960, height: 432 });
  expect(scale).toHaveBeenCalledWith(2, 2);
  for (const city of cities) {
    colors.clear();
    const frame = { city, meters: 0, elapsed: 0, phase: 0, top: false, still: true, boost: false };
    render(frame);
    expect(colors.size).toBeGreaterThan(6);
    snapshots.add([...colors].join(","));
    render({ ...frame, still: false, elapsed: 12, meters: 54, boost: true });
    render({ ...frame, top: true });
  }
  expect(snapshots.size).toBe(cities.length);
  expect(cache).toHaveBeenCalledTimes(cities.length);
  expect(restore).toHaveBeenCalledTimes(cities.length);
});
