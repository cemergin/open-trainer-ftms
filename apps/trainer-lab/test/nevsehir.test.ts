import { decoration } from "../src/ui/nevsehir/market";
import { onRoad } from "../src/ui/nevsehir/light";
import { point } from "../src/ui/nevsehir/legs";
import { bike } from "../src/ui/rider-geometry";
import { afterEach, expect, it, vi } from "vitest";
import { defaultKit } from "../src/rider-kit";
import { loadCrowds, saveCrowds } from "../src/services";
import { valleyView } from "../src/ui/nevsehir/valley";
import { cheeringAt, extraCrowds } from "../src/ui/spectators";
import { streetEffort } from "../src/ui/street-satire";
import { racePack } from "../src/ui/race-pack";
import { createNevsehir } from "../src/ui/nevsehir/scene";
import { courseArt } from "../src/ui/nevsehir/assets";
vi.mock("../src/ui/nevsehir/assets", () => ({ courseArt: vi.fn() }));
afterEach(() => vi.unstubAllGlobals());

it("keeps shadows at both tyre contacts through turns and casts raised parts away from sunrise", () => {
  for (const lean of [-0.068, 0, 0.068]) {
    for (const forward of [0, bike.wheelbase]) {
      const ground = point([forward, 0]);
      expect(onRoad([forward, 0], lean)).toEqual(ground);
      const [x, y] = onRoad([forward, bike.radius], lean);
      expect(x).toBeGreaterThan(ground[0]);
      expect(y).toBeGreaterThan(ground[1]);
    }
  }
});

it("keeps road texture and tyre contacts at the same projected distance through bends", () => {
  for (const meters of [0, 55, 125, 946, 999.9, 1001]) {
    const view = valleyView(meters, false);
    for (const ahead of [-1, 0, 7, 18, 36, 60]) {
      const { x, y } = view.project(ahead);
      const row = view.row(y);
      expect(row.distance).toBeCloseTo(meters + ahead);
      expect(row.x).toBeCloseTo(x);
      expect(view.project(ahead, 1).x).toBeLessThan(x + row.scale * 155);
    }
  }
});
it("keeps five riders in depth order at the start and moves overtaken riders aside", () => {
  expect(racePack(0, 0).map((p) => p.ahead)).toEqual([30, 24, 18, 12, 6]);
  expect(racePack(0, 6).at(-1)).toMatchObject({ i: 0, ahead: 0, lane: -1.18 });
  expect(racePack(0, 1006)).toEqual(racePack(0, 6));
});
it("adds cheering sections during hard efforts and returns to normal after recovery", () => {
  const base = {
    city: "Nevşehir" as const,
    meters: 220,
    elapsed: 28,
    phase: 0,
    kit: defaultKit,
    still: false,
    boost: false,
  };
  expect(extraCrowds({ ...base, hard: true })).toBe(true);
  expect(extraCrowds({ ...base, effort: streetEffort(110, 120, 120) })).toBe(true);
  expect(extraCrowds({ ...base, effort: streetEffort(75, 100, 100) })).toBe(false);
  for (const meters of [140, 590, 950, 1999]) expect(cheeringAt(meters, false)).toBe(true);
  expect(cheeringAt(220, false)).toBe(false);
  expect(cheeringAt(220, true)).toBe(true);
  expect(cheeringAt(460, true)).toBe(false);
  expect(cheeringAt(-1, true)).toBe(false);
});
it("remembers crowds locally and stays usable with storage blocked", () => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: store.get.bind(store), setItem: store.set.bind(store) });
  expect(loadCrowds()).toBe(true);
  saveCrowds(false);
  expect(loadCrowds()).toBe(false);
  vi.stubGlobal("localStorage", undefined);
  expect(() => saveCrowds(false)).not.toThrow();
  expect(loadCrowds()).toBe(true);
});
it("doesn't overwrite a pixel city if loading fails after changing course", async () => {
  const fillText = vi.fn();
  const ctx = {
    canvas: { style: {}, dataset: {} },
    save: vi.fn(),
    restore: vi.fn(),
    fillRect: vi.fn(),
    fillText,
  } as unknown as CanvasRenderingContext2D;
  const current = {
    city: "Nevşehir" as const,
    meters: 0,
    elapsed: 0,
    phase: 0,
    kit: defaultKit,
    still: true,
    boost: false,
  };
  vi.mocked(courseArt).mockRejectedValue(new Error("Offline"));
  const cinema = createNevsehir(ctx);
  cinema.draw(current);
  cinema.cancel();
  await Promise.resolve();
  expect(fillText).toHaveBeenCalledTimes(1);
  createNevsehir(ctx).draw(current);
  await Promise.resolve();
  expect(fillText).toHaveBeenLastCalledWith(expect.stringContaining("unavailable"), 240, 108);
});

it("preserves local market details with crowds off and leaves open road between stalls", () => {
  const all = (crowds: boolean, hard: boolean): (string | undefined)[] =>
    Array.from({ length: 100 }, (_, i) =>
      [-1, 1].map((side) => decoration(i, side, crowds, hard)),
    ).flat();
  const count = (crowds: boolean, hard: boolean): number =>
    all(crowds, hard).filter((item) => item === "fans").length;
  expect(count(false, true)).toBe(0);
  expect(count(true, true)).toBeGreaterThan(count(true, false));
  expect(count(true, false)).toBeGreaterThan(0);
  expect(all(false, false)).toEqual(
    expect.arrayContaining(["carpets", "pottery", "nazar", "tea", "lavender", "fruit", undefined]),
  );
});

it("renders the latest frame after decode and returns to pixel art without a stale repaint", async () => {
  const gradient = { addColorStop: vi.fn() };
  const commands: unknown[][] = [];
  const drawImage = (...args: unknown[]): void => {
    commands.push(args);
  };
  const coordinates = (...values: number[]): void => {
    if (!values.every(Number.isFinite)) throw new Error("Nonfinite geometry");
  };
  const pixels = new Uint8ClampedArray([
    200, 230, 20, 255, 100, 50, 30, 255, 0, 0, 0, 0, 20, 21, 24, 255,
  ]);
  const waist = new Uint8ClampedArray(10 * 10 * 4).fill(255);
  waist.set(pixels);
  const ctx = {
    save: vi.fn(),
    restore: vi.fn(),
    fillText: vi.fn(),
    clearRect: vi.fn(),
    fillRect: coordinates,
    rotate: coordinates,
    translate: coordinates,
    transform: coordinates,
    scale: coordinates,
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: coordinates,
    lineTo: coordinates,
    quadraticCurveTo: coordinates,
    bezierCurveTo: coordinates,
    ellipse: coordinates,
    arc: coordinates,
    stroke: vi.fn(),
    fill: vi.fn(),
    drawImage,
    createRadialGradient: () => gradient,
    createLinearGradient: () => gradient,
    getImageData: () => ({ data: waist.slice() }),
    putImageData: vi.fn(),
  };
  const canvas = { style: { imageRendering: "" }, dataset: {}, getContext: () => ctx };
  Object.assign(ctx, { canvas });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => ctx }) });
  const image = (): HTMLImageElement =>
    ({ naturalWidth: 10, naturalHeight: 10 }) as HTMLImageElement;
  const art = {
    road: image(),
    valley: image(),
    jersey: image(),
    market: image(),
    roadside: image(),
  };
  vi.mocked(courseArt).mockResolvedValue(art);
  const { createScene } = await import("../src/ui/circuit-art");
  const ready = vi.fn();
  const draw = createScene(canvas as unknown as HTMLCanvasElement, ready);
  const scene = {
    city: "Nevşehir" as const,
    meters: 0,
    elapsed: 0,
    phase: 0,
    pedalReach: 1,
    speedKph: 30,
    kit: defaultKit,
    still: false,
    boost: false,
  };
  draw(scene);
  draw({ ...scene, city: "Miami" });
  await Promise.resolve();
  expect(ready).not.toHaveBeenCalled();
  expect(canvas.style.imageRendering).toBe("pixelated");
  draw(scene);
  await Promise.resolve();
  expect(ready).toHaveBeenCalledOnce();
  expect(canvas.style.imageRendering).toBe("auto");
  expect(commands.some(([src]) => src === art.valley)).toBe(true);
  expect(commands.some(([src]) => src === art.market)).toBe(true);
  expect(ctx.fillText).toHaveBeenCalledWith("17", 0, 0);
  commands.length = 0;
  draw({ ...scene, meters: 946, elapsed: 100, boost: true, pickupAge: 0.2 });
  expect(commands.some(([src, , v]) => src === art.roadside && v === 501)).toBe(true);
  commands.length = 0;
  draw({ ...scene, meters: 946, elapsed: 100, crowds: false, still: true });
  expect(commands.some(([src, , v]) => src === art.roadside && v === 501)).toBe(false);
  expect(ctx.putImageData).toHaveBeenCalledTimes(6);
  const recolored = ctx.putImageData.mock.calls[0]?.[0] as ImageData;
  // Preserve the hands and blend out only the lower middle of the photo.
  expect(recolored.data[4 * 90 + 3]).toBe(255);
  expect(recolored.data[4 * 95 + 3]).toBe(0);
  expect(recolored.data[4 * 99 + 3]).toBe(255);
  draw({ ...scene, meters: 999.8, kit: { ...defaultKit, number: 29, jersey: "#34344f" } });
  expect(ctx.fillText).toHaveBeenCalledWith("29", 0, 0);
  draw({ ...scene, city: "Rio de Janeiro", meters: 946 });
  expect(canvas.style.imageRendering).toBe("pixelated");
});

it("keeps the Nevşehir cleats opposed and knees tracking over the pedals for a full revolution", async () => {
  const { stroke } = await import("../src/ui/nevsehir/legs");
  const center = point(bike.bottom);
  for (let i = 0; i < 72; i++) {
    const t = (i * Math.PI) / 36;
    const left = stroke(-1, Math.sin(t), Math.cos(t));
    const right = stroke(1, Math.sin(t), Math.cos(t));
    expect(left.pedal[0] + right.pedal[0]).toBeCloseTo(center[0] * 2);
    expect(left.pedal[1] + right.pedal[1]).toBeCloseTo(center[1] * 2);
    for (const { hip, knee, ankle, heel, toe, pedal, crank } of [left, right]) {
      expect(knee[1]).toBeGreaterThan(hip[1]);
      expect(ankle[1]).toBeGreaterThan(knee[1]);
      expect(Math.abs(knee[0] - pedal[0])).toBeLessThan(85);
      expect(Math.abs(pedal[0] - crank[0])).toBeCloseTo(39.28);
      expect(pedal[0]).toBeGreaterThan(heel[0]);
      expect(pedal[0]).toBeLessThan(toe[0]);
      expect(pedal[1]).toBeGreaterThan(ankle[1]);
    }
  }
});
