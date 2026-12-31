import { alpineComparison, riderPose, poseName } from "../src/rider-poses";
import { afterEach, expect, it, vi } from "vitest";
import { bibLabel, defaultKit, isRiderKit, rivalKits, palette } from "../src/rider-kit";
import { saveKit, loadKit, savePins, loadPins } from "../src/services/kit-storage";
import { rivals } from "../src/arcade";

afterEach(() => vi.unstubAllGlobals());

it("keeps every rider distinct for all 99 race numbers", () => {
  for (let number = 1; number <= 99; number++) {
    const others = rivalKits(number).map((kit) => kit.number);
    expect(new Set([number, ...others]).size).toBe(rivals.length + 1);
    expect(bibLabel({ ...defaultKit, number })).toEqual(String(number).padStart(2, "0"));
  }
});

it("remembers all six fields separately from rides", () => {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => data.get(key),
    setItem: (key: string, value: string) => data.set(key, value),
  });
  const kit = {
    jersey: "#fc97b5",
    shorts: "#4967fa",
    helmet: "#b198fb",
    bike: "#d6fa54",
    skin: "#623321",
    number: 8,
  };
  expect(loadKit()).toEqual(defaultKit);
  expect(saveKit(kit)).toBe(true);
  expect(saveKit({ ...kit, number: 100 })).toBe(false);
  expect(loadKit()).toEqual(kit);
  expect([...data.keys()]).toEqual(["open-trainer:rider-kit:v1"]);
});

it("validates bib bounds, colors and skin tones on read", () => {
  for (const number of [0, -1, 100, NaN, 2.5, "01", null])
    expect(isRiderKit({ ...defaultKit, number })).toBe(false);
  for (const skin of Object.values(palette("skin")))
    expect(isRiderKit({ ...defaultKit, skin })).toBe(true);
  for (const value of [
    null,
    {},
    { ...defaultKit, skin: defaultKit.jersey },
    { ...defaultKit, bike: "other" },
  ]) {
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(value) });
    expect(loadKit()).toEqual(defaultKit);
  }
});

it("falls back safely when storage is blocked, corrupt or full", () => {
  vi.stubGlobal("localStorage", {
    getItem: () => "{",
    setItem: () => {
      throw new Error("quota");
    },
  });
  expect(loadKit()).toEqual(defaultKit);
  expect(saveKit(defaultKit)).toBe(false);
  vi.stubGlobal("localStorage", undefined);
  expect(loadKit()).toEqual(defaultKit);
  expect(saveKit(defaultKit)).toBe(false);
});

it("stores only known poses and keeps the pre-gallery kit format valid", () => {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => data.get(key),
    setItem: (key: string, value: string) => data.set(key, value),
  });
  expect(isRiderKit(defaultKit)).toBe(true);
  for (const pose of [0, 1.5, "5", 52, null])
    expect(isRiderKit({ ...defaultKit, pose })).toBe(false);
  expect(saveKit({ ...defaultKit, pose: 51 })).toBe(true);
  expect(savePins(new Set([3, 19, 51, 52]))).toBe(true);
  expect([...loadPins()]).toEqual([3, 19, 51]);
  expect(loadKit()).toEqual({ ...defaultKit, pose: 51 });
  vi.stubGlobal("localStorage", undefined);
  expect(loadPins().size).toBe(0);
  expect(savePins(new Set())).toBe(false);
});

it("retains the original six picks alongside the Climber and Tour blend", () => {
  expect([1, 11, 15, 21, 25, 31].map((id) => poseName(riderPose(id)))).toEqual([
    "01 · Pursuit Anime",
    "11 · Climber Anime",
    "15 · Climber Neon",
    "21 · Tour Anime",
    "25 · Tour Neon",
    "31 · Rouleur Anime",
  ]);
  expect(alpineComparison.map((p) => p.id)).toEqual([11, 51, 21, 15]);
  const base = riderPose(11);
  const tour = riderPose(21);
  expect(riderPose(51)).toMatchObject({
    ...base,
    id: 51,
    width: tour.width,
    spread: (tour.spread + base.spread) / 2,
    rimLight: true,
  });
  expect(poseName(riderPose(51))).toBe("51 · Alpine Glow");
});
