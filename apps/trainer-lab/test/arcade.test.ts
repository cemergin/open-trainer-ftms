import { describe, expect, it } from "vitest";
import { Circuit, type Race, inPocket, position } from "../src/arcade";
import type { RideSample } from "../src/ride";
import { cityForLap } from "../src/ui/circuit-map";
import { usablePowerRange } from "../src/ride-control";

function sample(seconds: number, fields: Partial<RideSample> = {}): RideSample {
  return {
    seconds,
    watts: 100,
    cadence: 80,
    speed: 36,
    distanceKm: seconds / 100,
    target: 100,
    ...fields,
  };
}
describe("Sunset Circuit", () => {
  it("scores a 10 second pocket streak and gates only once, including after recovery", () => {
    const samples = Array.from({ length: 10 }, (_, i) => sample(i + 1));
    const live = new Circuit();
    live.update(samples.slice(0, 5), 0.05);
    const race = live.update(samples, 0.1);
    expect(race).toMatchObject({ meters: 100, points: 300, pickups: 2, streak: 10, best: 10 });
    expect(live.update(samples, 0.1)).toEqual(race);
    expect(new Circuit().update(samples, 0.1)).toEqual(race);
  });
  it("matches the displayed tolerance and excludes missing power or non-ERG samples", () => {
    expect(inPocket(105, 100)).toBe(true);
    expect(inPocket(189, 200)).toBe(false);
    expect(inPocket(190, 200)).toBe(true);
    expect(inPocket(0, 0)).toBe(false);
    expect(inPocket(null, 100)).toBe(false);
  });
  it("breaks streaks after gaps and missed targets, keeping the best", () => {
    const ride = [
      sample(0.5),
      sample(2),
      sample(8),
      sample(9),
      sample(10, { watts: null }),
      sample(11),
    ];
    expect(new Circuit().update(ride, 0.11)).toMatchObject({ best: 2, streak: 1 });
  });
  it("estimates only when speed is missing, without altering logged distance", () => {
    const samples = [
      sample(1, { speed: null, watts: 120, distanceKm: 0 }),
      sample(2, { speed: 0, distanceKm: 0 }),
    ];
    expect(new Circuit().update(samples, 0)).toMatchObject({ meters: 5, estimated: true });
    expect(samples[0]?.distanceKm).toBe(0);
  });
  it("collects automatically when pedaling but skips a coasting pickup", () => {
    const first = sample(1, { distanceKm: 1 });
    const coasting = sample(2, { distanceKm: 1.04 });
    coasting.cadence = 0;
    expect(new Circuit().update([first, coasting], 1.04)).toMatchObject({
      pickups: 1,
      lap: 2,
      points: 1090,
    });
  });
  it("ranks the rider by distance against five paced rivals", () => {
    expect(position(0, 0)).toBe(6);
    expect(position(10, 55)).toBe(5);
    expect(position(10, 100)).toBe(1);
  });
});
it("rejects unsupported trainer grids before preview or dispatch", () => {
  expect(usablePowerRange({ minimum: 601, maximum: 900, increment: 5 })).toBe(false);
  expect(usablePowerRange({ minimum: -5, maximum: 1, increment: 10 })).toBe(false);
  expect(usablePowerRange({ minimum: -5, maximum: 700, increment: 10 })).toBe(true);
});

it("keeps the diamond visible until the recorded crossing", () => {
  const game = new Circuit();
  const samples = [sample(1, { distanceKm: 0.039 })];
  expect(game.update(samples, 0.041).meters).toBeLessThan(40);
  samples.push(sample(2, { distanceKm: 0.042 }));
  expect(game.update(samples, 0.042).pickups).toBe(1);
  samples.push(sample(3, { distanceKm: 0.045 }));
  expect(game.update(samples, 0.045).pickups).toBe(1);
});
it("uses measured speed and sustained power to overtake without altering recorded distance", () => {
  const samples = Array.from({ length: 20 }, (_, i) =>
    sample(i + 1, { distanceKm: (i + 1) * 0.004, speed: 14.4 }),
  );
  const race = new Circuit().update(samples, 0.08);
  expect(race.boostPercent).toBe(20);
  expect(race.meters).toBeCloseTo(88);
  expect(position(20, race.meters)).toBeLessThan(position(20, 80));
  expect(samples.at(-1)?.distanceKm).toBe(0.08);
  expect(
    new Circuit().update([...samples, sample(21, { watts: 140, distanceKm: 0.084 })], 0.084)
      .boostPercent,
  ).toBe(0);
});
it("caps the non-ERG power bonus and never boosts a stationary bike", () => {
  const race = (watts: number, speed: number): Race =>
    new Circuit().update([sample(1, { target: 0, watts, speed })], 0.01);
  expect(race(100, 36).boostPercent).toBe(10);
  expect(race(600, 36).boostPercent).toBe(20);
  expect(race(250, 0).boostPercent).toBe(0);
});

it("rotates the tour every lap and honors a pinned city", () => {
  expect([1, 2, 3, 4, 5].map((lap) => cityForLap("tour", lap))).toEqual([
    "Miami",
    "Tokyo",
    "Istanbul",
    "New York",
    "Miami",
  ]);
  expect(cityForLap("Istanbul", 5)).toBe("Istanbul");
});
