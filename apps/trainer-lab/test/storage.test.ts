import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RideRecord } from "../src/ride";
import { createWorkout } from "../src/workout";
import { spiceWorkout } from "../src/workout-spice";
import {
  clearCheckpoint,
  exportAllData,
  importRideBackup,
  listRides,
  loadCheckpoint,
  loadRide,
  rideCsv,
  rateRide,
  trainerLog,
  pinRide,
  RIDE_HISTORY_LIMIT,
  saveCheckpoint,
  saveRide,
  type RideCheckpoint,
} from "../src/services/storage";

const KEY = "open-trainer:rides:v2";
const LEGACY_KEY = "open-trainer:last-ride:v1";
const record: RideRecord = {
  version: 1,
  startedAt: "2026-09-27T12:00:00.000Z",
  name: "Steady ride",
  simulator: false,
  seconds: 1,
  distanceKm: 0.01,
  averagePower: 100,
  workKj: 0.1,
  completed: false,
  samples: [{ seconds: 1, watts: 100, cadence: null, speed: 36, target: 100 }],
};
const checkpoint: RideCheckpoint = {
  version: 1,
  workout: createWorkout("endurance", 30, 100),
  record,
  adjustment: 5,
  savedAt: "2026-09-27T12:00:01.000Z",
};
let stored: Map<string, string>;
let setItem: ReturnType<typeof vi.fn>;

beforeEach(() => {
  stored = new Map();
  setItem = vi.fn((key: string, value: string) => {
    stored.set(key, value);
  });
  vi.stubGlobal("localStorage", { getItem: (key: string) => stored.get(key) ?? null, setItem });
});
afterEach(() => vi.unstubAllGlobals());

describe("saved ride history", () => {
  it("pins only completed trainer recordings, preserving samples across backup and unpin", async () => {
    const slot = "2026-09-27/endurance/30/classic";
    await saveRide(record);
    expect(await pinRide(record.startedAt, slot)).toBe(false);
    await saveRide({ ...record, simulator: true, completed: true });
    expect(await pinRide(record.startedAt, slot)).toBe(false);
    await saveRide({ ...record, completed: true });
    expect(await pinRide(record.startedAt, "wrong")).toBe(false);
    expect(await pinRide(record.startedAt, slot)).toBe(true);
    const backup = await exportAllData();
    stored.clear();
    await importRideBackup(backup);
    expect(loadRide()?.plannedSlot).toBe(slot);
    expect(await pinRide(record.startedAt, undefined)).toBe(true);
    expect(loadRide()).toEqual({ ...record, completed: true });
  });
  it("does not double-book a slot or repin a ride without unpinning", async () => {
    const slot = "2026-09-27/endurance/30/classic";
    const other = "2026-09-26T12:00:00.000Z";
    await saveRide({ ...record, completed: true, plannedSlot: slot });
    await saveRide({ ...record, completed: true, startedAt: other });
    expect(await pinRide(other, slot)).toBe(false);
    expect(await pinRide(record.startedAt, "2026-09-25/endurance/30/classic")).toBe(false);
    expect(await pinRide(record.startedAt, undefined)).toBe(true);
    expect(await pinRide(other, slot)).toBe(true);
    expect(
      trainerLog()
        .filter((r) => r.plannedSlot === slot)
        .map((r) => r.startedAt),
    ).toEqual([other]);
  });
  it("counts an archived partial ride but excludes demos and active checkpoints", async () => {
    await saveRide({ ...record, simulator: true, startedAt: "2026-09-26T12:00:00.000Z" });
    expect(await saveCheckpoint(checkpoint)).toBe(true);
    expect(trainerLog()).toEqual([]);
    expect(await rateRide(record.startedAt, 8)).toBe(false);
    await saveRide(record);
    expect(trainerLog()).toEqual([record]);
  });
  it("stores validated plans, planned and actual targets and a reversible effort rating", async () => {
    const plan = checkpoint.workout;
    const samples = record.samples.map((sample) => ({
      ...sample,
      plannedTarget: 180,
      ergState: "eased" as const,
      intervalName: '=1,"2"',
      intervalIndex: 3,
    }));
    const activity = { ...record, plan, samples };
    expect(await rateRide(record.startedAt, 6)).toBe(false);
    expect(await saveRide(activity)).toBe(true);
    expect(await rateRide(record.startedAt, 6)).toBe(true);
    expect(loadRide()).toMatchObject({ ...activity, effortRating: 6 });
    for (const rating of [0, 11, 1.5, NaN])
      expect(await rateRide(record.startedAt, rating)).toBe(false);
    expect(await rateRide(record.startedAt, undefined)).toBe(true);
    expect(loadRide()).toEqual(activity);
    const csv = rideCsv(activity);
    expect(csv).toContain("planned_watts,erg_state,interval_number,interval_name");
    expect(csv).toContain(`,180,eased,4,"'=1,""2"""`);
    const backup = await exportAllData();
    stored.clear();
    await importRideBackup(backup);
    expect(loadRide()).toEqual(activity);
    for (const invalid of [
      backup.replace('"eased"', '"invalid"'),
      backup.replace('"plannedTarget":180', '"plannedTarget":601'),
      backup.replace('"watts":60', '"watts":900'),
    ]) {
      expect(invalid).not.toBe(backup);
      await expect(importRideBackup(invalid)).rejects.toThrow(/valid/);
    }
  });
  it("keeps open-ended rides distinct from unfinished workouts", async () => {
    expect(await saveRide({ ...record, openEnded: true })).toBe(true);
    expect(loadRide()?.openEnded).toBe(true);
    stored.set(KEY, JSON.stringify([{ ...record, openEnded: "false" }]));
    expect(listRides()).toEqual([]);
  });

  it("round-trips measurements and upserts the same ride instead of duplicating autosaves", async () => {
    expect(await saveRide(record)).toBe(true);
    expect(loadRide()).toEqual(record);
    const updated = { ...record, seconds: 2, simulator: true };
    expect(await saveRide(updated)).toBe(true);
    expect(listRides()).toEqual([updated]);
  });

  it("preserves earlier rides and returns the latest first", async () => {
    const older = { ...record, startedAt: "2026-09-26T12:00:00.000Z", simulator: true };
    expect(await saveRide(record)).toBe(true);
    expect(await saveRide(older)).toBe(true);
    expect(listRides()).toEqual([record, older]);
    expect(loadRide()).toEqual(record);
  });

  it("retains the advertised number of most recent full rides", async () => {
    for (let day = 1; day <= RIDE_HISTORY_LIMIT + 1; day++) {
      expect(
        await saveRide({ ...record, startedAt: new Date(Date.UTC(2026, 8, day)).toISOString() }),
      ).toBe(true);
    }
    const rides = listRides();
    expect(rides).toHaveLength(RIDE_HISTORY_LIMIT);
    expect(rides.at(-1)?.startedAt).toBe("2026-09-02T00:00:00.000Z");
    expect(rides[0]?.samples).toEqual(record.samples);
  });

  it("migrates the legacy latest ride without changing its data", async () => {
    stored.set(LEGACY_KEY, JSON.stringify(record));
    expect(loadRide()).toEqual(record);
    expect(JSON.parse(stored.get(KEY) ?? "null")).toEqual({
      version: 2,
      rides: [record],
      checkpoint: null,
    });
    expect(stored.has(LEGACY_KEY)).toBe(true);
    expect(await saveRide({ ...record, startedAt: "2026-09-28T12:00:00.000Z" })).toBe(true);
    expect(listRides()).toHaveLength(2);
  });

  it("still reads legacy data if migration is blocked by storage quota", async () => {
    stored.set(LEGACY_KEY, JSON.stringify(record));
    setItem.mockImplementation(() => {
      throw new Error("Quota exceeded");
    });
    expect(loadRide()).toEqual(record);
    expect(await saveRide({ ...record, seconds: 2 })).toBe(false);
    expect(loadRide()).toEqual(record);
  });

  it("returns no ride for absent or invalid JSON", async () => {
    expect(loadRide()).toBeNull();
    stored.set(KEY, "not JSON");
    expect(loadRide()).toBeNull();
  });

  it.each([
    { version: 2 },
    { startedAt: "not a date" },
    { simulator: "false" },
    { completed: null },
    { seconds: -1 },
    { distanceKm: "0" },
    { workKj: null },
    { averagePower: "100" },
    { samples: [null] },
    { samples: [{ ...record.samples[0], seconds: "1" }] },
    { samples: [{ ...record.samples[0], watts: "=IMPORTDATA(1)" }] },
    { samples: [{ ...record.samples[0], cadence: undefined }] },
    { measuredSeconds: -1 },
    { measuredSeconds: 2 },
    { intensity: 49 },
    { intensity: 151 },
    { intensity: 51 },
    { intensity: 56 },
    { intensity: 149 },
    { intensity: 99.5 },
    { intensity: "110" },
    { intensity: null },
    { intensity: 110, controlMode: "terrain" },
    { intensity: 90, controlMode: "resistance" },
  ])("ignores malformed records while keeping valid history: %j", async (invalid) => {
    stored.set(
      KEY,
      JSON.stringify({ version: 2, rides: [{ ...record, ...invalid }, record], checkpoint: null }),
    );
    expect(listRides()).toEqual([record]);
  });

  it("handles disabled storage without throwing or reporting save success", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("Storage blocked");
      },
      setItem: () => {
        throw new Error("Quota exceeded");
      },
    });
    expect(await saveRide(record)).toBe(false);
    expect(await saveCheckpoint(checkpoint)).toBe(false);
    expect(await clearCheckpoint()).toBe(false);
    expect(loadRide()).toBeNull();
    expect(loadCheckpoint()).toBeNull();
  });

  it("preserves stored history when a later save exceeds quota", async () => {
    expect(await saveRide(record)).toBe(true);
    const before = stored.get(KEY);
    setItem.mockImplementation(() => {
      throw new Error("Quota exceeded");
    });
    expect(await saveRide({ ...record, seconds: 2 })).toBe(false);
    expect(stored.get(KEY)).toBe(before);
    expect(loadRide()).toEqual(record);
  });

  it("does not overwrite an unknown future store version", async () => {
    const future = JSON.stringify({ version: 3, rides: [record] });
    stored.set(KEY, future);
    expect(await saveRide(record)).toBe(false);
    expect(await clearCheckpoint()).toBe(false);
    expect(stored.get(KEY)).toBe(future);
  });
});

describe("ride recovery checkpoints", () => {
  it("finishes in one write even when the quota cannot fit the new record alongside its checkpoint", async () => {
    expect(await saveCheckpoint(checkpoint)).toBe(true);
    const limit = stored.get(KEY)?.length ?? 0;
    setItem.mockClear().mockImplementation((key: string, value: string) => {
      if (value.length > limit) throw new Error("Quota exceeded");
      stored.set(key, value);
    });
    const end = {
      ...record,
      seconds: 2,
      samples: [...record.samples, { seconds: 2, watts: 102, cadence: 82, speed: 36, target: 100 }],
    };
    expect(await saveRide(end, checkpoint.savedAt)).toBe(true);
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(loadRide()).toEqual(end);
    expect(loadCheckpoint()).toBeNull();
    expect(await saveCheckpoint(checkpoint)).toBe(false);
  });

  it("keeps another tab's checkpoint when an older ride is saved or tries to autosave", async () => {
    const other = { ...record, startedAt: "2026-09-26T12:00:00.000Z" };
    expect(await saveCheckpoint(checkpoint)).toBe(true);
    expect(await saveCheckpoint({ ...checkpoint, record: other })).toBe(false);
    expect(await saveRide(other)).toBe(true);
    expect(loadCheckpoint()).toEqual(checkpoint);
    expect(listRides()).toEqual([record, other]);
  });

  it("records a pending stop and upgrades it on acknowledgement without reopening recovery", async () => {
    expect(await saveCheckpoint(checkpoint)).toBe(true);
    const pending = { ...record, seconds: 1800 };
    expect(await saveRide(pending, checkpoint.savedAt)).toBe(true);
    const finished = { ...pending, completed: true };
    expect(await saveRide(finished)).toBe(true);
    expect(await saveRide(pending)).toBe(false);
    expect(await saveCheckpoint(checkpoint)).toBe(false);
    expect(loadCheckpoint()).toBeNull();
    expect(listRides()).toEqual([finished]);
  });

  it("rejects stale edits and finishes even when both tabs paused at the same time", async () => {
    expect(await saveCheckpoint(checkpoint)).toBe(true);
    const edited = { ...checkpoint, adjustment: 10, savedAt: "2026-09-27T12:00:03.000Z" };
    expect(await saveCheckpoint(edited, checkpoint.savedAt)).toBe(true);
    expect(await saveCheckpoint(checkpoint, checkpoint.savedAt)).toBe(false);
    expect(await saveRide(record, checkpoint.savedAt)).toBe(false);
    expect(loadCheckpoint()).toEqual(edited);
    expect(await saveRide(record, edited.savedAt)).toBe(true);
    expect(await saveCheckpoint(edited, edited.savedAt)).toBe(false);
    expect(loadCheckpoint()).toBeNull();
  });

  it("reserves a history slot for an older recovery through a full backup import and finish", async () => {
    expect(await saveCheckpoint(checkpoint)).toBe(true);
    const rides = Array.from({ length: RIDE_HISTORY_LIMIT }, (_, i) => ({
      ...record,
      startedAt: new Date(Date.parse(record.startedAt) + (i + 1) * 1000).toISOString(),
    }));
    const result = await importRideBackup(JSON.stringify({ version: 2, rides }));
    expect(result.imported).toBe(RIDE_HISTORY_LIMIT - 1);
    expect(loadCheckpoint()).toEqual(checkpoint);
    const end = { ...record, seconds: 1800, completed: true };
    expect(await saveRide(end, checkpoint.savedAt)).toBe(true);
    expect(listRides()).toHaveLength(RIDE_HISTORY_LIMIT);
    expect(listRides().at(-1)).toEqual(end);
    expect(loadCheckpoint()).toBeNull();
  });

  it("keeps the exact stepped Spice mix in recovery and backups", async () => {
    const workout = spiceWorkout(createWorkout("hills", 20, 120), "hills", 42);
    const spiced = { ...checkpoint, workout, record: { ...record, name: workout.name } };
    expect(await saveCheckpoint(spiced)).toBe(true);
    expect(loadCheckpoint()).toEqual(spiced);
    expect(JSON.parse(await exportAllData()).checkpoint.workout).toEqual(workout);
  });

  it("preserves reference power, heat level, and intensity together", async () => {
    const workout = spiceWorkout(createWorkout("hills", 20, 120), "hills", 42, "hot");
    const saved = {
      ...checkpoint,
      workout,
      record: { ...record, name: workout.name, intensity: 110 },
    };
    expect(await saveCheckpoint(saved)).toBe(true);
    expect(loadCheckpoint()).toEqual(saved);
    expect(JSON.parse(await exportAllData()).checkpoint).toEqual(saved);
  });

  it("accepts old Spice checkpoints without reference power, heat level, or intensity", async () => {
    const workout = { ...checkpoint.workout, spice: { mode: "endurance" as const, variation: 2 } };
    delete workout.referenceWatts;
    const legacy = { ...checkpoint, workout };
    expect(await saveCheckpoint(legacy)).toBe(true);
    expect(loadCheckpoint()).toEqual(legacy);
  });

  it.each([0, 24, 601, "100", null])("rejects invalid reference power %j", (referenceWatts) => {
    stored.set(
      KEY,
      JSON.stringify({
        version: 2,
        rides: [record],
        checkpoint: { ...checkpoint, workout: { ...checkpoint.workout, referenceWatts } },
      }),
    );
    expect(loadCheckpoint()).toBeNull();
    expect(loadRide()).toEqual(record);
  });

  it.each([
    null,
    { mode: "free", variation: 1 },
    { mode: "unknown", variation: 1 },
    { mode: "hills", variation: 0 },
    { mode: "hills", variation: 10000 },
    { mode: "hills", variation: 1.5 },
    { mode: "hills", variation: "2" },
    { mode: "hills", variation: 2, level: "extra" },
    { mode: "hills", variation: 2, level: null },
  ])("rejects invalid Spice metadata without losing ride history: %j", async (spice) => {
    stored.set(
      KEY,
      JSON.stringify({
        version: 2,
        rides: [record],
        checkpoint: {
          ...checkpoint,
          workout: { ...checkpoint.workout, spice },
        },
      }),
    );
    expect(loadCheckpoint()).toBeNull();
    expect(loadRide()).toEqual(record);
  });

  it("atomically checkpoints progress and history without duplicate rides", async () => {
    expect(await saveCheckpoint(checkpoint)).toBe(true);
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(loadCheckpoint()).toEqual(checkpoint);
    expect(listRides()).toEqual([record]);
    const newer = { ...checkpoint, record: { ...record, seconds: 2 }, adjustment: -5 };
    expect(await saveCheckpoint(newer)).toBe(true);
    expect(loadCheckpoint()).toEqual(newer);
    expect(listRides()).toEqual([newer.record]);
  });

  it("restores an open-ended workout's infinite duration from valid JSON", async () => {
    const workout = createWorkout("free", 30, 100);
    const free = {
      ...checkpoint,
      workout,
      record: { ...record, name: workout.name, simulator: true },
    };
    expect(await saveCheckpoint(free)).toBe(true);
    expect(JSON.parse(stored.get(KEY) ?? "null").checkpoint.workout.steps[0].seconds).toBeNull();
    expect(loadCheckpoint()).toEqual(free);
    expect(loadCheckpoint()?.workout.steps[0]?.seconds).toBe(Infinity);
  });

  it("preserves exact measured duration for average-power recovery", async () => {
    const measured = { ...checkpoint, record: { ...record, measuredSeconds: 0.9 } };
    expect(await saveCheckpoint(measured)).toBe(true);
    expect(loadCheckpoint()?.record).toEqual(measured.record);
  });

  it.each([
    null,
    { ...checkpoint, version: 2 },
    { ...checkpoint, savedAt: "bad date" },
    { ...checkpoint, adjustment: "5" },
    { ...checkpoint, record: { ...record, completed: true } },
    { ...checkpoint, record: { ...record, name: "Different workout" } },
    { ...checkpoint, record: { ...record, seconds: 1800 } },
    { ...checkpoint, workout: { ...checkpoint.workout, steps: [] } },
    {
      ...checkpoint,
      workout: {
        ...checkpoint.workout,
        steps: [{ name: "Invalid", seconds: null, watts: 100, effort: "steady" }],
      },
    },
    {
      ...checkpoint,
      workout: {
        ...checkpoint.workout,
        steps: [{ name: "Invalid", seconds: 1800, watts: 100, effort: { toString: null } }],
      },
    },
    { ...checkpoint, workout: { ...checkpoint.workout, seconds: 20 } },
  ])("ignores malformed or completed recovery without losing history: %j", async (invalid) => {
    stored.set(KEY, JSON.stringify({ version: 2, rides: [record], checkpoint: invalid }));
    expect(loadCheckpoint()).toBeNull();
    expect(loadRide()).toEqual(record);
  });

  it("rejects invalid checkpoints without altering saved progress", async () => {
    expect(await saveCheckpoint(checkpoint)).toBe(true);
    expect(await saveCheckpoint({ ...checkpoint, adjustment: Infinity })).toBe(false);
    expect(
      await saveCheckpoint({ ...checkpoint, workout: null } as unknown as RideCheckpoint),
    ).toBe(false);
    expect(loadCheckpoint()).toEqual(checkpoint);
  });

  it("keeps the previous checkpoint when a save exceeds quota", async () => {
    expect(await saveCheckpoint(checkpoint)).toBe(true);
    const before = stored.get(KEY);
    setItem.mockImplementation(() => {
      throw new Error("Quota exceeded");
    });
    expect(await saveCheckpoint({ ...checkpoint, record: { ...record, seconds: 2 } })).toBe(false);
    expect(stored.get(KEY)).toBe(before);
    expect(loadCheckpoint()).toEqual(checkpoint);
  });

  it("clears recovery without deleting history", async () => {
    expect(await saveCheckpoint(checkpoint)).toBe(true);
    expect(await clearCheckpoint()).toBe(true);
    expect(loadCheckpoint()).toBeNull();
    expect(listRides()).toEqual([record]);
  });
});

describe("ride data exports", () => {
  it("exports missing measurements as blanks and identifies real versus simulated data", async () => {
    const rows = rideCsv(record).split("\n");
    expect(rows[0]).toBe(
      "elapsed_seconds,power_watts,cadence_rpm,speed_kph,target_watts,data_source,ride_started_at",
    );
    expect(rows[1]).toBe("1.00,100,,36,100,trainer,2026-09-27T12:00:00.000Z");
    expect(rideCsv({ ...record, simulator: true })).toContain(",simulator,");
  });

  it("exports retained rides, recovery, version, and retention metadata as JSON", async () => {
    expect(await saveCheckpoint(checkpoint)).toBe(true);
    const exported = JSON.parse(await exportAllData());
    expect(exported).toMatchObject({
      version: 2,
      rides: [record],
      checkpoint,
      historyLimit: RIDE_HISTORY_LIMIT,
    });
    expect(Number.isFinite(Date.parse(exported.exportedAt))).toBe(true);
  });

  it("reports unreadable storage instead of exporting an apparently empty archive", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("Storage blocked");
      },
    });
    await expect(exportAllData()).rejects.toThrow("Storage blocked");
  });
});

it("rejects distances too large to represent in metres", async () => {
  expect(await saveRide({ ...record, distanceKm: Number.MAX_VALUE })).toBe(false);
});
