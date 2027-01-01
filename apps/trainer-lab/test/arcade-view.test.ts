import { afterEach, expect, it, vi } from "vitest";
import type { Ride } from "../src/ride";
import { mountArcade } from "../src/ui/arcade";
import type { Frame } from "../src/ui/circuit-art";

const frames: Frame[] = [];
vi.mock("../src/ui/circuit-art", () => ({
  createScene: () => (frame: Frame) => frames.push({ ...frame }),
}));
vi.mock("../src/ui/kit-editor", () => ({ mountKitEditor: vi.fn() }));

class ElementStub {
  onclick?: () => void;
  classList = { toggle: vi.fn() };
  style = {};
  value = "tour";
  attributes = new Map<string, string>();
  setAttribute = (key: string, value: string): void => {
    this.attributes.set(key, value);
  };
  getAttribute = (key: string): string | undefined => this.attributes.get(key);
  append = vi.fn();
  getContext = (): null => null;
  add = vi.fn();
}

afterEach(() => {
  frames.length = 0;
  vi.unstubAllGlobals();
});

it("animates scenery without moving the pack and suspends animation on Dashboard, reduced motion and pause", () => {
  const elements = new Map<string, ElementStub>();
  const element = (id: string): ElementStub => {
    const el = elements.get(id) ?? new ElementStub();
    elements.set(id, el);
    return el;
  };
  for (const type of [
    "HTMLElement",
    "HTMLCanvasElement",
    "HTMLSelectElement",
    "HTMLButtonElement",
    "Option",
  ])
    vi.stubGlobal(type, ElementStub);
  vi.stubGlobal("location", { search: "" });
  vi.stubGlobal("document", {
    createElement: () => new ElementStub(),
    getElementById: element,
    body: new ElementStub(),
  });
  const motion = { matches: false };
  vi.stubGlobal("matchMedia", () => motion);
  const pending = new Map<number, FrameRequestCallback>();
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    pending.set(++id, fn);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (handle: number) => pending.delete(handle));
  const advance = (ms: number): void => {
    const fn = pending.get(id);
    pending.delete(id);
    fn?.(ms);
  };
  let ride: Ride | undefined = undefined;
  const update = mountArcade(() => update(ride));
  update(ride);
  update(ride);
  const time = performance.now();
  advance(time + 1);
  advance(time + 101);
  expect(frames.at(-1)?.ambient).toBeGreaterThan(frames[0]?.ambient ?? 0);
  const start = frames[0]?.phase;
  expect(Math.abs(start ?? 0)).toBeGreaterThan(0.5);
  expect(frames.at(-1)).toMatchObject({ meters: 0, phase: start, elapsed: 0 });
  element("dashboard-view").onclick?.();
  expect(pending.size).toBe(0);
  element("arcade-view").onclick?.();
  expect(pending.size).toBe(1);
  motion.matches = true;
  update(ride);
  expect(frames.at(-1)?.still).toBe(true);
  expect(frames.at(-1)?.effort?.pedaling).toBe(false);
  expect(pending.size).toBe(0);
  motion.matches = false;
  ride = {
    active: true,
    status: "riding",
    controlMode: "erg",
    samples: [],
    elapsed: 10,
    telemetry: { instantaneousCadenceRpm: 85 },
  } as unknown as Ride;
  update(ride);
  advance(time + 200);
  expect(frames.at(-1)?.phase).not.toBe(start);
  expect(frames.at(-1)?.effort?.pedaling).toBe(true);
  const last = frames.at(-1)?.phase;
  const telemetry = ride.telemetry;
  if (!telemetry) throw new Error("Missing simulated telemetry");
  delete telemetry.instantaneousCadenceRpm;
  telemetry.instantaneousPowerWatts = 130;
  advance(time + 260);
  const animated = frames.at(-1)?.phase;
  expect(animated).not.toBe(last);
  expect(telemetry.instantaneousCadenceRpm).toBeUndefined();
  telemetry.instantaneousCadenceRpm = 0;
  advance(time + 320);
  expect(frames.at(-1)?.phase).toBe(animated);
  ride.status = "paused";
  update(ride);
  expect(pending.size).toBe(0);
  expect(frames.at(-1)?.ambient).toBe(10);
  ride.status = "riding";
  update(ride);
  expect(pending.size).toBe(1);
  element("city").value = "Tokyo";
  update(ride);
  expect(frames.at(-1)?.city).toBe("Tokyo");
  expect(pending.size).toBe(1);
  ride.samples.push(
    ...Array.from({ length: 12 }, (_, i) => ({
      seconds: i + 1,
      watts: 100,
      cadence: 80,
      target: 100,
      speed: 25,
    })),
  );
  ride.elapsed = 12;
  update(ride);
  expect(element("race-event")).toMatchObject({ textContent: "STEADY +125" });
  ride.status = "finished";
  update(ride);
  expect(pending.size).toBe(0);
  ride = undefined;
  update(ride);
  expect(pending.size).toBe(1);
});
