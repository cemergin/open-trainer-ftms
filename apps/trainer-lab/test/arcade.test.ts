import { describe, expect, it } from "vitest";
import { FrameClock } from "../src/ui/animation";
import { Circuit, type Race, position, rivalGap } from "../src/arcade";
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
  it("scores a 10 second pocket streak only once, including after recovery", () => {
    const samples = Array.from({ length: 10 }, (_, i) => sample(i + 1));
    const live = new Circuit();
    live.update(samples.slice(0, 5), 0.05);
    const race = live.update(samples, 0.1);
    expect(race).toMatchObject({
      meters: 60,
      points: 185,
      rhythmBonus: 25,
      streak: 10,
      best: 10,
    });
    expect(live.update(samples, 0.1)).toEqual(race);
    expect(new Circuit().update(samples, 0.1)).toEqual(race);
  });
  it("gives no streak or boost for a held trainer target, even at the planned watts", () => {
    for (const watts of [100, 180]) {
      const samples = Array.from({ length: 15 }, (_, i) =>
        sample(i + 1, { watts, plannedTarget: 180, ergState: "low-cadence" }),
      );
      expect(new Circuit().update(samples, 0)).toMatchObject({
        streak: 0,
        best: 0,
        boostPercent: 0,
        rhythmBonus: 0,
      });
    }
  });
  it("keeps the lead contested and earns a fresh consistency goal each lap", () => {
    const live = new Circuit();
    const ride: RideSample[] = [];
    const positions = new Set<number>();
    for (let i = 1; i <= 1800; i++) {
      ride.push(sample(i));
      const race = live.update(ride, 0);
      if (i > 1500) positions.add(position(i, race.meters));
      if (i === 60) expect(race).toMatchObject({ goals: 1, lapSeconds: 60 });
      if (i === 142) expect(race).toMatchObject({ goals: 1, lapSeconds: 1, lap: 2 });
    }
    expect([...positions].sort()).toEqual([1, 2]);
    expect(live.update(ride, 0)).toEqual(new Circuit().update(ride, 0));
    expect(rivalGap(4, 61, 0)).toBeGreaterThan(rivalGap(4, 60, 0));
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
  it("keeps ERG movement independent of trainer gearing and measured distance", () => {
    const run = (speed: number | null, distanceKm: number): Race =>
      new Circuit().update([sample(1, { speed, distanceKm })], distanceKm, "erg");
    const low = run(5, 0.001);
    expect(low).toMatchObject({ gameSpeedKph: 21.6, meters: 6, estimated: true });
    expect(run(55, 0.015)).toEqual(low);
    expect(run(null, 0)).toEqual(low);
    expect(run(0, 0)).toEqual(low);
  });
  it("calibrates the power curve and credits only the first fractional second", () => {
    const race = (watts: number): Race => new Circuit().update([sample(0.25, { watts })], 0.02);
    expect(race(100).meters).toBe(1.5);
    expect(race(50).gameSpeedKph).toBeCloseTo(17.14, 2);
    expect(race(200).gameSpeedKph).toBe(21.6);
    expect(race(1800).gameSpeedKph).toBe(21.6);
    expect(race(0).meters).toBe(0);
    expect(new Circuit().update([], 0, "erg").gameSpeedKph).toBeNull();
  });
  it("falls back to wheel speed only without watts and never propels a stopped crank", () => {
    const run = (patch: Partial<RideSample>): Race =>
      new Circuit().update([sample(1, patch)], 0.01, "erg");
    expect(run({ watts: null })).toMatchObject({
      gameSpeedKph: 21.6,
      meters: 6,
      estimated: false,
      streak: 0,
    });
    expect(run({ watts: null, speed: null })).toMatchObject({ gameSpeedKph: null, meters: 0 });
    expect(run({ cadence: 0 })).toMatchObject({ gameSpeedKph: 0, meters: 0, streak: 0 });
    expect(run({ cadence: null })).toMatchObject({ meters: 6, streak: 1 });
    expect(run({ target: 0, watts: 0 })).toMatchObject({ meters: 0, boostPercent: 0 });
  });
  it("preserves earned streak through a target change without awarding unearned bonuses", () => {
    const samples = Array.from({ length: 10 }, (_, i) => sample(i + 1));
    const game = new Circuit();
    game.update(samples, 0.1);
    for (let i = 11; i <= 15; i++) samples.push(sample(i, { target: 200 }));
    const paused = game.update(samples, 0.15);
    expect(paused).toMatchObject({ streak: 10, best: 10, boostPercent: 0 });
    expect(paused.gameSpeedKph).toBeCloseTo(17.14, 2);
    expect(game.bonus).toBe(125);
    expect(game.update(samples, 0.15)).toEqual(paused);
    const resumed = [...samples, sample(16, { target: 200, watts: 200 })];
    const live = game.update(resumed, 0.16);
    expect(live).toMatchObject({ streak: 11, boostPercent: 20 });
    expect(new Circuit().update(resumed, 0.16)).toEqual(live);
    expect(new Circuit().update([...samples, sample(16, { target: 200 })], 0.16).streak).toBe(0);
  });
  it.each([{ cadence: 0 }, { watts: null }, { watts: 0 }])(
    "resets streak during grace for %o",
    (fields) => {
      expect(
        new Circuit().update([sample(1), sample(2, { target: 180, ...fields })], 0.02).streak,
      ).toBe(0);
    },
  );
  it("scores distance without collectible bonuses", () => {
    const first = sample(1, { target: 0, watts: null, distanceKm: 1 });
    const coasting = sample(2, { target: 0, distanceKm: 1.04 });
    coasting.cadence = 0;
    expect(new Circuit().update([first, coasting], 1.04)).toMatchObject({
      lap: 2,
      points: 1040,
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

it("advances continuously through former pickup positions between recorded samples", () => {
  const game = new Circuit();
  const samples: RideSample[] = [];
  const clock = new FrameClock();
  let previous = 0;
  for (let tick = 1; tick <= 160; tick++) {
    const seconds = tick / 4;
    if (tick === 1 || tick % 4 === 0)
      samples.push(sample(seconds, { watts: 131, target: 131, cadence: 86 }));
    const race = game.update(samples, 0, "erg", seconds);
    for (let frame = 0; frame < 15; frame++) {
      const rendered = clock.sample(race.meters, frame === 0 ? 0.25 : 0, 1 / 60);
      expect(rendered).toBeGreaterThan(previous);
      previous = rendered;
    }
  }
  expect(
    new Circuit().update([sample(1, { target: 0, distanceKm: 0.039 })], 0.041).meters,
  ).toBeCloseTo(41);
});
it("uses sustained ERG power to overtake without altering recorded distance", () => {
  const samples = Array.from({ length: 20 }, (_, i) =>
    sample(i + 1, { distanceKm: (i + 1) * 0.004, speed: 14.4 }),
  );
  const race = new Circuit().update(samples, 0.08);
  expect(race.boostPercent).toBe(20);
  expect(race.meters).toBeCloseTo(132);
  expect(race.gameSpeedKph).toBeCloseTo(25.92);
  expect(position(20, race.meters)).toBeLessThan(position(20, 80));
  expect(samples.at(-1)?.distanceKm).toBe(0.08);
  expect(
    new Circuit().update([...samples, sample(21, { watts: 140, distanceKm: 0.084 })], 0.084)
      .boostPercent,
  ).toBe(0);
});
it("gives equal pacing, rivals and points to equal relative efforts", () => {
  function race(watts: number): Race {
    const samples = Array.from({ length: 60 }, (_, i) => sample(i + 1, { watts, target: watts }));
    return new Circuit().update(samples, 0, "erg");
  }
  const easy = race(55);
  expect(race(320)).toEqual(easy);
  expect(position(easy.rivalSeconds, easy.meters)).toBe(1);
  expect(easy.rhythmBonus).toBe(150);
});

it("rewards a steady cadence without penalizing a power-only trainer's pocket streak", () => {
  const run = (cadence: (i: number) => number | null): Race =>
    new Circuit().update(
      Array.from({ length: 10 }, (_, i) => sample(i + 1, { cadence: cadence(i) })),
      0,
      "erg",
    );
  expect(run((i) => 80 + (i % 6))).toMatchObject({ streak: 10, rhythmBonus: 25 });
  expect(run((i) => 80 + i)).toMatchObject({ streak: 10, rhythmBonus: 0 });
  expect(run(() => null)).toMatchObject({ streak: 10, rhythmBonus: 0, boostPercent: 20 });
  expect(run((i) => (i === 7 ? null : 80)).rhythmBonus).toBe(0);
});

it.each(["terrain", "resistance"] as const)(
  "rewards consistent pedaling in %s without encouraging raw watts",
  (mode) => {
    const samples = Array.from({ length: 20 }, (_, i) => sample(i + 1, { target: 0, watts: 60 }));
    const game = new Circuit();
    expect(game.update(samples.slice(0, 9), 0.09, mode).boostPercent).toBe(0);
    const race = game.update(samples, 0.2, mode);
    expect(race).toMatchObject({ streak: 20, boostPercent: 20, meters: 220 });
    expect(
      new Circuit().update(
        samples.map((s) => ({ ...s, watts: 450 })),
        0.2,
        mode,
      ),
    ).toEqual(race);
    expect(
      new Circuit().update(
        samples.map((s) => ({ ...s, cadence: null })),
        0.2,
        mode,
      ),
    ).toEqual(race);
    expect(
      new Circuit().update(
        samples.map((s) => ({ ...s, watts: null })),
        0.2,
        mode,
      ),
    ).toEqual(race);
    expect(
      game.update([...samples, sample(21, { target: 0, cadence: 86 })], 0.21, mode),
    ).toMatchObject({ streak: 1, boostPercent: 0 });
    for (const stopped of [
      { speed: 0 },
      { cadence: 0 },
      { cadence: null, watts: 0 },
      { seconds: 30 },
    ]) {
      const ride = [...samples, sample(21, { target: 0, ...stopped })];
      expect(new Circuit().update(ride, 0.21, mode)).toMatchObject({ streak: 0, boostPercent: 0 });
    }
  },
);

it("matches the free-mode pack to unboosted pace and replays it after recovery", () => {
  const climb = Array.from({ length: 120 }, (_, i) =>
    sample(i + 1, { target: 0, speed: 10.8, distanceKm: 0.003 * (i + 1) }),
  );
  const game = new Circuit();
  game.update(climb.slice(0, 50), 0.15, "terrain");
  const live = game.update(climb, 0.36, "terrain");
  expect(live).toEqual(new Circuit().update(climb, 0.36, "terrain"));
  expect(live.rivalSeconds).toBeCloseTo(60);
  expect(live.meters).toBeCloseTo(426);
  expect(position(live.rivalSeconds, live.meters)).toBe(1);
  expect(position(120, live.meters)).toBeGreaterThan(1);
});

it("rotates the tour every lap and honors a pinned city", () => {
  expect(Array.from({ length: 21 }, (_, i) => cityForLap("tour", i + 1))).toEqual([
    "Miami",
    "Tokyo",
    "Istanbul",
    "New York",
    "Los Angeles",
    "Amsterdam",
    "Athens",
    "Bangkok",
    "Paris",
    "London",
    "Hong Kong",
    "Shanghai",
    "Moscow",
    "Sydney",
    "Rio de Janeiro",
    "Singapore",
    "San Francisco",
    "Cairo",
    "Ciudad de México",
    "Nevşehir",
    "Miami",
  ]);
  expect(cityForLap("Rio", 1)).toBe("Rio de Janeiro");
  expect(cityForLap("Nevşehir", 2)).toBe("Nevşehir");
  expect(cityForLap("CDMX", 1)).toBe("Ciudad de México");
  expect(cityForLap("Istanbul", 5)).toBe("Istanbul");
});

it("retains free effort speed and the estimated non-ERG fallback", () => {
  const game = new Circuit();
  const first = sample(1, { target: 0, watts: 120, speed: null, distanceKm: 0 });
  const race = game.update([first], 0, "terrain");
  expect(race.meters).toBeCloseTo(5);
  expect(race.gameSpeedKph).toBeCloseTo(18);
  expect(race.estimated).toBe(true);
  expect(first.distanceKm).toBe(0);
});
it("holds each sample's speed until the next reading, then freezes during a pause or zero cadence", () => {
  const game = new Circuit();
  const samples = [sample(0.25)];
  const moving = game.update(samples, 0.1, "erg", 0.75);
  expect(moving.meters).toBeCloseTo(4.5);
  expect(game.update(samples, 0.2, "erg", 0.75)).toEqual(moving);
  samples.push(sample(1, { cadence: 0 }));
  const stopped = game.update(samples, 0.2, "erg", 1);
  expect(stopped.meters).toBeCloseTo(6);
  expect(stopped.gameSpeedKph).toBe(0);
  // The rider stays put but the pack moves on while the ride clock advances.
  const coasting = { ...stopped, rivalSeconds: 1.75 };
  expect(game.update(samples, 0.3, "erg", 1.75)).toEqual(coasting);
  expect(new Circuit().update(samples, 0.3, "erg", 1.75)).toEqual(coasting);
});
