import { expect, it, vi } from "vitest";
import { comparable, personalBest, replay, medals, Ghost } from "../src/personal-best";
import type { RideRecord } from "../src/ride";
import { createWorkout } from "../src/workout";
import { Progress } from "../src/progress";
import { racePack, ghostKit } from "../src/ui/race-pack";
import { defaultKit } from "../src/rider-kit";
import { rivals } from "../src/arcade";
const plan = createWorkout("endurance", 15, 100);
const record: RideRecord = {
  version: 1,
  startedAt: "2026-01-04T12:00:00Z",
  name: plan.name,
  simulator: false,
  seconds: 900,
  completed: true,
  controlMode: "erg",
  plan,
  samples: Array.from({ length: 900 }, (_, i) => ({
    seconds: i + 1,
    watts: 100,
    target: 100,
    cadence: 90,
    speed: 24,
    distanceKm: (i + 1) / 150,
  })),
  distanceKm: 6,
  averagePower: 100,
  workKj: 90,
};
const target = {
  startedAt: "2026-01-07T00:00:00Z",
  workout: plan,
  simulator: false,
  routeId: undefined,
  controlMode: record.controlMode,
};
it("selects the furthest comparable completed game trace and replays up to the ride clock", async () => {
  const slow = {
    ...record,
    startedAt: "2026-01-05T12:00:00Z",
    samples: record.samples.map((s) => ({ ...s, watts: 40 })),
  };
  const read = vi.fn((r: RideRecord) => Promise.resolve(r));
  const ghost = await personalBest(
    [slow, { ...slow, completed: false }, record],
    target,
    read,
    () => false,
  );
  expect(read).toHaveBeenCalledTimes(2);
  expect(ghost?.ride).toBe(record);
  expect(ghost?.at(0)).toBe(0);
  const mid = ghost?.at(450.5);
  expect(mid).toBeGreaterThan(0);
  expect(ghost?.at(450.5)).toBe(mid);
  expect(ghost?.at(900)).toBe(replay(record).meters);
  expect(ghost?.at(901)).toBeNull();
  const terrain = new Ghost({ ...record, controlMode: "terrain" });
  expect(terrain.at(0.5)).toBeCloseTo(1000 / 300);
  expect(terrain.at(900)).toBe(replay(terrain.ride).meters);
  expect(await personalBest([record], target, read, () => true)).toBeUndefined();
});
it("does not compare demos, partial, skipped, different routes, or modified workouts", () => {
  for (const change of [
    { simulator: true },
    { startedAt: target.startedAt },
    { completed: false },
    { workoutElapsed: 905 },
    { controlMode: "terrain" as const },
    { routeId: "other" },
    { seconds: 5 },
    { plan: createWorkout("endurance", 15, 120) },
  ]) {
    expect(comparable({ ...record, ...change }, target)).toBe(false);
  }
  expect(racePack(50, 500, 1503).find((r) => r.i === rivals.length)).toMatchObject({ ahead: 3 });
  expect(racePack(50, 500, null)).toEqual(racePack(50, 500));
  expect(ghostKit(defaultKit)).toMatchObject({ number: defaultKit.number, jersey: "#99e5fa" });
});
it("keeps the first badge date from completed trainer rides only", () => {
  const data = new Progress();
  data.add({ ...record, simulator: true });
  data.add({ ...record, completed: false });
  expect(data.awards.size).toBe(0);
  data.add(record);
  data.add({ ...record, startedAt: "2026-01-06T12:00:00Z" });
  expect(data.awards.size).toBe(medals.length);
  expect(data.awards.get("In rhythm")).toMatchObject({
    date: "2026-01-04",
    startedAt: record.startedAt,
  });
});
