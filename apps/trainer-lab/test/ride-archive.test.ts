import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { RideCheckpoint, RideStore } from "../src/services/storage";
import type { RideRecord } from "../src/ride";
import { createWorkout } from "../src/workout";

const db = vi.hoisted(() => ({
  read: vi.fn<() => Promise<RideStore | null>>(),
  write: vi.fn<(store: RideStore) => Promise<void>>(),
  check: vi.fn(),
  hasDistance: () => true,
  totals: { bytes: 450, samples: 1 },
  full: vi.fn<(record: RideRecord) => Promise<RideRecord>>(),
}));
vi.mock("../src/services/ride-archive", () => ({ openRideArchive: async () => db }));
const previous: RideRecord = {
  version: 1,
  name: "Steady ride",
  simulator: true,
  startedAt: "2027-01-03T16:00:00Z",
  seconds: 1,
  distanceKm: 0.1,
  averagePower: 115,
  workKj: 0.1,
  completed: false,
  samples: [{ seconds: 1, watts: 115, speed: 35, cadence: 80, target: 120, distanceKm: 0.1 }],
};
const checkpoint: RideCheckpoint = {
  version: 1,
  record: previous,
  adjustment: 0,
  savedAt: "2027-01-03T16:00:01Z",
  workout: createWorkout("endurance", 30, 120),
};
const updated: RideCheckpoint = {
  ...checkpoint,
  savedAt: "2027-01-03T16:00:02Z",
  record: {
    ...previous,
    seconds: 2,
    intensity: 105,
    samples: [...previous.samples, { seconds: 2, watts: 119, speed: 34, cadence: 87, target: 125 }],
  },
};
const initial: RideStore = { version: 2, rides: [previous], checkpoint };
let data: Map<string, string>;
beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  data = new Map();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  };
  vi.stubGlobal("indexedDB", {});
  vi.stubGlobal("sessionStorage", storage);
  vi.stubGlobal("localStorage", storage);
  db.read.mockResolvedValue(initial);
  db.full.mockResolvedValue(previous);
});
afterEach(() => vi.unstubAllGlobals());

it("migrates legacy recovery once, reads summaries from memory and fetches full traces for export", async () => {
  const service = await import("../src/services/storage");
  data.set("open-trainer:rides:v2", JSON.stringify(initial));
  db.read.mockResolvedValueOnce(null);
  expect(await service.initializeRideArchive()).toBe(true);
  expect(JSON.parse(data.get("open-trainer:rides:v2") ?? "null").rides).toEqual([]);
  expect(db.write).toHaveBeenCalledWith(initial);
  expect(service.hasRideDistance(previous)).toBe(true);
  expect(service.rideStorageInfo()).toMatchObject({ samples: 1, bytes: 450, rides: 1 });
  expect(service.loadCheckpoint()).toEqual(checkpoint);
  expect(service.listRides()).toEqual([previous]);
  expect(db.read).toHaveBeenCalledTimes(2);
  expect(db.full).toHaveBeenCalledOnce();
  const exported = JSON.parse(await service.exportAllData());
  expect(exported.rides).toEqual([previous]);
  expect(db.full).toHaveBeenCalledTimes(2);
  expect(db.check).toHaveBeenCalledTimes(2);
  db.full.mockResolvedValue({ ...previous, seconds: -1 });
  await expect(service.exportAllData()).rejects.toThrow("Invalid ride recording");
});

it("uses the other tab's committed migration, never a second local history", async () => {
  const service = await import("../src/services/storage");
  db.read.mockResolvedValueOnce(null);
  db.write.mockRejectedValueOnce(new Error("Conflict"));
  expect(await service.initializeRideArchive()).toBe(true);
  expect(service.loadCheckpoint()).toEqual(checkpoint);
  db.write.mockRejectedValueOnce(new Error("Quota"));
  expect(await service.saveCheckpoint(updated)).toBe(false);
  expect(service.loadCheckpoint()).toEqual(checkpoint);
  expect(data.size).toBe(0);
  await service.clearCheckpoint();
  await service.deleteRide(previous.startedAt);
  expect(service.listRides()).toEqual([]);
});

it("preserves existing migration data when the first database write fails", async () => {
  const service = await import("../src/services/storage");
  data.set("open-trainer:rides:v2", JSON.stringify(initial));
  db.read.mockResolvedValue(null);
  db.write.mockRejectedValueOnce(new Error("Quota"));
  expect(await service.initializeRideArchive()).toBe(false);
  expect(await service.saveRide(previous)).toBe(false);
  expect(() => service.rideStorageInfo()).toThrow("unavailable");
  await expect(service.exportAllData()).rejects.toThrow("unavailable");
  expect(data.get("open-trainer:rides:v2")).toBe(JSON.stringify(initial));
});

it("rejects an invalid summary or recovered checkpoint before use", async () => {
  const service = await import("../src/services/storage");
  db.read.mockResolvedValueOnce({ ...initial, rides: [{ ...previous, seconds: -1 }] });
  expect(await service.initializeRideArchive()).toBe(false);
  db.read.mockResolvedValueOnce({ ...initial, checkpoint: { ...checkpoint, adjustment: NaN } });
  expect(await service.initializeRideArchive()).toBe(false);
  expect(await service.initializeRideArchive()).toBe(true);
});

it("journals only the unsaved tail, including paused intensity edits, and consumes it once", async () => {
  const service = await import("../src/services/storage");
  expect(await service.initializeRideArchive()).toBe(true);
  service.saveRideExit(updated, false);
  expect(
    JSON.parse(data.get("open-trainer:ride-exit") ?? "null").checkpoint.record.samples,
  ).toHaveLength(1);
  expect(await service.initializeRideArchive()).toBe(true);
  expect(data.size).toBe(0);
  expect(service.loadCheckpoint()).toEqual(updated);
  expect(service.listRides()).toEqual([updated.record]);
});

it("keeps newer edits from another tab and rejects malformed or detached tails", async () => {
  const service = await import("../src/services/storage");
  await service.initializeRideArchive();
  service.saveRideExit(updated, false);
  db.read.mockResolvedValueOnce({
    ...initial,
    checkpoint: { ...checkpoint, savedAt: updated.savedAt, adjustment: 5 },
  });
  await service.initializeRideArchive();
  expect(service.loadCheckpoint()?.adjustment).toBe(5);
  for (const patch of [{ offset: -1 }, { offset: 7 }, { checkpoint: null }]) {
    data.set(
      "open-trainer:ride-exit",
      JSON.stringify({ checkpoint: updated, base: checkpoint.savedAt, ...patch }),
    );
    await service.initializeRideArchive();
    expect(service.loadCheckpoint()).toEqual(checkpoint);
  }
  service.saveRideExit({ ...updated, record: { ...updated.record, seconds: 0 } }, false);
  await service.initializeRideArchive();
  expect(db.write).not.toHaveBeenCalled();
});

it("preserves a finished ride when page teardown interrupts its final transaction", async () => {
  const service = await import("../src/services/storage");
  await service.initializeRideArchive();
  service.saveRideExit(updated, true);
  await service.initializeRideArchive();
  expect(service.loadCheckpoint()).toBeNull();
  expect(service.loadRide()).toEqual(updated.record);
  expect(db.write).toHaveBeenCalledOnce();
});

it("handles denied tab storage and unavailable indexedDB", async () => {
  const service = await import("../src/services/storage");
  vi.stubGlobal("indexedDB", undefined);
  expect(await service.initializeRideArchive()).toBe(true);
  expect(service.hasRideDistance(previous)).toBe(true);
  service.saveRideExit(checkpoint, false);
  expect(data.size).toBe(0);
  vi.stubGlobal("indexedDB", {});
  vi.stubGlobal("sessionStorage", null);
  expect(await service.initializeRideArchive()).toBe(true);
  expect(() => service.saveRideExit(updated, false)).not.toThrow();
  expect(service.loadCheckpoint()).toEqual(checkpoint);
});

it("keeps an original if readback drops samples or another tab changes the original during migration", async () => {
  const service = await import("../src/services/storage");
  const original = JSON.stringify(initial);
  const key = "open-trainer:rides:v2";
  data.set(key, original);
  db.read.mockResolvedValueOnce(null);
  db.full.mockResolvedValueOnce({ ...previous, samples: [] });
  await service.initializeRideArchive();
  expect(data.get(key)).toBe(original);
  db.read.mockResolvedValueOnce(null);
  db.full.mockImplementationOnce(async () => {
    data.set(key, "newer");
    return previous;
  });
  await service.initializeRideArchive();
  expect(data.get(key)).toBe("newer");
  const malformed = JSON.stringify({ ...initial, rides: [null] });
  data.set(key, malformed);
  db.read.mockResolvedValueOnce(null);
  await service.initializeRideArchive();
  expect(data.get(key)).toBe(malformed);
});
