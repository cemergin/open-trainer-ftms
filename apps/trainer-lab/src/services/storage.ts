import type { RideRecord, RideSample } from "../ride";
import { WORKOUT_OPTIONS, type SpiceLevel, type Workout, type WorkoutStep } from "../workout";
import { validWorkoutIntensity } from "../workout-intensity";
import { validWorkoutCadence, validWorkoutPower, WORKOUT_LIMITS } from "../workout-profile";

const KEY = "open-trainer:rides:v2";
export const BACKUP_BYTE_LIMIT = 20_000_000;
const SAMPLE_LIMIT = 86_400;
const LEGACY_KEY = "open-trainer:last-ride:v1";
export const RIDE_HISTORY_LIMIT = 100;

export interface RideCheckpoint {
  version: 1;
  workout: Workout;
  record: RideRecord;
  adjustment: number;
  savedAt: string;
}

interface RideStore {
  version: 2;
  rides: RideRecord[];
  checkpoint: RideCheckpoint | null;
}

/** Finalize history and the matching recovery in a single storage write. */
export function saveRide(record: RideRecord, expectedSavedAt?: string): boolean {
  if (!validRecord(record)) return false;
  return updateStore((store) => {
    const current = store.checkpoint;
    const finishing = current?.record.startedAt === record.startedAt;
    if (expectedSavedAt !== undefined && (!finishing || current.savedAt !== expectedSavedAt))
      throw new Error("This ride has changed in another tab.");
    const previous = finishing
      ? current.record
      : store.rides.find((ride) => ride.startedAt === record.startedAt);
    if (
      previous &&
      (previous.seconds > record.seconds || (previous.completed && !record.completed))
    )
      throw new Error("Cannot overwrite a newer ride.");
    store.rides = newestRides([record, ...store.rides], finishing ? record : current?.record);
    if (!store.rides.includes(record)) throw new Error("Ride is outside the history limit.");
    if (finishing) store.checkpoint = null;
  });
}

export function listRides(): RideRecord[] {
  try {
    return readStore().rides;
  } catch {
    return [];
  }
}

export function loadRide(): RideRecord | null {
  return listRides()[0] ?? null;
}

export function saveCheckpoint(checkpoint: RideCheckpoint, expectedSavedAt?: string): boolean {
  return updateStore((store) => {
    const valid = decodeCheckpoint(encodeCheckpoint(checkpoint));
    if (!valid) throw new Error("Invalid ride checkpoint.");
    const current = store.checkpoint;
    if (expectedSavedAt !== undefined && current?.savedAt !== expectedSavedAt)
      throw new Error("This ride has changed in another tab.");
    if (current) {
      if (
        current.record.startedAt !== valid.record.startedAt ||
        current.record.seconds > valid.record.seconds
      )
        throw new Error("Another ride or newer progress is already saved.");
    } else if (store.rides.some((ride) => ride.startedAt === valid.record.startedAt)) {
      throw new Error("This ride has already ended.");
    }
    store.rides = newestRides(store.rides, valid.record);
    store.checkpoint = valid;
  });
}

export function loadCheckpoint(): RideCheckpoint | null {
  try {
    return readStore().checkpoint;
  } catch {
    return null;
  }
}

export function clearCheckpoint(): boolean {
  return updateStore((store) => {
    store.checkpoint = null;
  });
}

export function exportAllData(): string {
  const store = readStore();
  return JSON.stringify(
    {
      ...store,
      checkpoint: encodeCheckpoint(store.checkpoint),
      exportedAt: new Date().toISOString(),
      historyLimit: RIDE_HISTORY_LIMIT,
    },
    null,
    2,
  );
}

export function rideCsv(record: RideRecord): string {
  const startedAt = new Date(record.startedAt).toISOString();
  const detailed =
    (record.sourceChanges?.length ?? 0) > 0 ||
    record.controlMode !== undefined ||
    record.samples.some(
      (sample) =>
        sample.heartRate !== undefined ||
        sample.distanceKm !== undefined ||
        sample.grade !== undefined ||
        sample.resistance !== undefined,
    );
  let sourceIndex = -1;
  return [
    "elapsed_seconds,power_watts,cadence_rpm,speed_kph,target_watts,data_source,ride_started_at" +
      (detailed
        ? ",heart_rate_bpm,distance_km,grade_percent,resistance_level,power_source,cadence_source,heart_rate_source,control_mode"
        : ""),
    ...record.samples.map((sample) => {
      const changes = record.sourceChanges ?? [];
      while (
        sourceIndex + 1 < changes.length &&
        (changes[sourceIndex + 1]?.seconds ?? Infinity) <= sample.seconds
      )
        sourceIndex++;
      const sources = changes[sourceIndex]?.sources;
      const row: (string | number)[] = [
        sample.seconds.toFixed(2),
        sample.watts ?? "",
        sample.cadence ?? "",
        sample.speed ?? "",
        sample.target,
        record.simulator ? "simulator" : "trainer",
        startedAt,
      ];
      if (detailed)
        row.push(
          sample.heartRate ?? "",
          sample.distanceKm ?? "",
          sample.grade ?? "",
          sample.resistance ?? "",
          sources?.power.source ?? "",
          sources?.cadence.source ?? "",
          sources?.heartRate.source ?? "",
          record.controlMode ?? "erg",
        );
      return row.join(",");
    }),
  ].join("\n");
}

function updateStore(update: (store: RideStore) => void): boolean {
  try {
    const store = readStore();
    update(store);
    writeStore(store);
    return true;
  } catch {
    return false;
  }
}

function readStore(): RideStore {
  const value = parse(localStorage.getItem(KEY));
  if (object(value) && value.version !== 2) throw new Error("Unsupported local ride data version.");
  if (object(value) && Array.isArray(value.rides)) {
    return {
      version: 2,
      rides: newestRides(value.rides.filter(validRecord)),
      checkpoint: decodeCheckpoint(value.checkpoint),
    };
  }
  const legacy = parse(localStorage.getItem(LEGACY_KEY));
  const store: RideStore = {
    version: 2,
    rides: validRecord(legacy) ? [legacy] : [],
    checkpoint: null,
  };
  if (store.rides.length) {
    try {
      writeStore(store);
    } catch {
      /* The legacy copy remains readable if migration cannot be persisted. */
    }
  }
  return store;
}

function writeStore(store: RideStore): void {
  localStorage.setItem(
    KEY,
    JSON.stringify({ ...store, checkpoint: encodeCheckpoint(store.checkpoint) }),
  );
}

function newestRides(rides: RideRecord[], reserved?: RideRecord): RideRecord[] {
  const unique = new Map<string, RideRecord>();
  if (reserved) unique.set(reserved.startedAt, reserved);
  for (const ride of rides) if (!unique.has(ride.startedAt)) unique.set(ride.startedAt, ride);
  const sorted = [...unique.values()].sort(
    (a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt),
  );
  const retained = sorted.slice(0, RIDE_HISTORY_LIMIT);
  // A backup can contain 100 rides newer than the one still in progress.
  if (reserved && !retained.includes(reserved)) retained[RIDE_HISTORY_LIMIT - 1] = reserved;
  return retained;
}

function encodeCheckpoint(checkpoint: RideCheckpoint | null): Record<string, unknown> | null {
  if (!checkpoint) return null;
  return {
    ...checkpoint,
    workout: {
      ...checkpoint.workout,
      steps: checkpoint.workout.steps.map((step) => ({
        ...step,
        seconds: step.seconds === Infinity ? null : step.seconds,
      })),
    },
  };
}

function decodeCheckpoint(value: unknown): RideCheckpoint | null {
  if (
    !object(value) ||
    value.version !== 1 ||
    !validRecord(value.record) ||
    value.record.completed ||
    !finite(value.adjustment) ||
    !timestamp(value.savedAt)
  )
    return null;
  const workout = decodeWorkout(value.workout);
  if (
    value.record.name !== workout?.name ||
    (workout.seconds !== null &&
      (value.record.workoutElapsed ?? value.record.seconds) >= workout.seconds)
  )
    return null;
  return {
    version: 1,
    record: value.record,
    workout,
    adjustment: value.adjustment,
    savedAt: value.savedAt,
  };
}

function decodeWorkoutStep(step: unknown, openEnded: boolean): WorkoutStep | null {
  if (
    !object(step) ||
    typeof step.name !== "string" ||
    !validWorkoutPower(step.watts) ||
    (step.endWatts !== undefined && !validWorkoutPower(step.endWatts)) ||
    (step.cadenceRpm !== undefined && !validWorkoutCadence(step.cadenceRpm)) ||
    typeof step.effort !== "string" ||
    !["easy", "steady", "hard"].includes(step.effort)
  )
    return null;
  const seconds = step.seconds === null && openEnded ? Infinity : step.seconds;
  if (seconds !== Infinity && (!nonnegative(seconds) || seconds === 0)) return null;
  return {
    name: step.name,
    seconds,
    watts: step.watts,
    effort: step.effort as WorkoutStep["effort"],
    ...(step.endWatts !== undefined ? { endWatts: step.endWatts } : {}),
    ...(step.cadenceRpm !== undefined ? { cadenceRpm: step.cadenceRpm } : {}),
  };
}

function matchesWorkoutDuration(steps: WorkoutStep[], seconds: number | null): boolean {
  if (seconds === null) return steps.length === 1 && steps[0]?.seconds === Infinity;
  const expandedSeconds = steps.reduce((total, step) => total + step.seconds, 0);
  return expandedSeconds <= WORKOUT_LIMITS.seconds && Math.abs(expandedSeconds - seconds) <= 0.001;
}

function decodeWorkout(value: unknown): Workout | null {
  if (
    !object(value) ||
    typeof value.name !== "string" ||
    !Array.isArray(value.steps) ||
    !value.steps.length ||
    value.steps.length > WORKOUT_LIMITS.steps
  )
    return null;
  if (
    value.seconds !== null &&
    (!nonnegative(value.seconds) || value.seconds === 0 || value.seconds > WORKOUT_LIMITS.seconds)
  )
    return null;
  const steps: WorkoutStep[] = [];
  for (const raw of value.steps) {
    const step = decodeWorkoutStep(raw, value.seconds === null);
    if (!step) return null;
    steps.push(step);
  }
  if (!matchesWorkoutDuration(steps, value.seconds)) return null;
  const spice = value.spice === undefined ? undefined : decodeSpice(value.spice);
  if (
    spice === null ||
    (spice && value.seconds === null) ||
    (value.referenceWatts !== undefined &&
      (!finite(value.referenceWatts) || value.referenceWatts < 25 || value.referenceWatts > 600))
  )
    return null;
  return {
    name: value.name,
    seconds: value.seconds,
    steps,
    ...(spice ? { spice } : {}),
    ...(value.referenceWatts === undefined ? {} : { referenceWatts: value.referenceWatts }),
  };
}

function decodeSpice(value: unknown): Workout["spice"] | null {
  if (!object(value)) return null;
  const mode = WORKOUT_OPTIONS.find((option) => option.id === value.mode)?.id;
  if (
    !mode ||
    mode === "free" ||
    !finite(value.variation) ||
    !Number.isInteger(value.variation) ||
    value.variation < 1 ||
    value.variation > 9999 ||
    (value.level !== undefined &&
      (typeof value.level !== "string" || !["mild", "spicy", "hot"].includes(value.level)))
  )
    return null;
  return {
    mode,
    variation: value.variation,
    ...(value.level === undefined ? {} : { level: value.level as SpiceLevel }),
  };
}

function validRideControls(value: Record<string, unknown>): boolean {
  return (
    (value.controlMode === undefined ||
      (typeof value.controlMode === "string" &&
        ["erg", "resistance", "terrain"].includes(value.controlMode))) &&
    (value.routeId === undefined ||
      (typeof value.routeId === "string" && value.routeId.length <= 100)) &&
    (value.workoutElapsed === undefined || nonnegative(value.workoutElapsed)) &&
    (value.controlTarget === undefined || finite(value.controlTarget)) &&
    (value.referenceWatts === undefined ||
      (finite(value.referenceWatts) &&
        value.referenceWatts >= 25 &&
        value.referenceWatts <= 600)) &&
    validWorkoutIntensity(value.intensity, value.controlMode)
  );
}

function validRecord(value: unknown): value is RideRecord {
  if (
    !object(value) ||
    value.version !== 1 ||
    typeof value.name !== "string" ||
    value.name.length > 200 ||
    !timestamp(value.startedAt) ||
    typeof value.simulator !== "boolean" ||
    typeof value.completed !== "boolean" ||
    (value.openEnded !== undefined && typeof value.openEnded !== "boolean") ||
    !nonnegative(value.seconds) ||
    !nonnegative(value.distanceKm) ||
    value.distanceKm > Number.MAX_SAFE_INTEGER / 1000 ||
    !nonnegative(value.workKj) ||
    (value.averagePower !== null && !nonnegative(value.averagePower)) ||
    !validRideControls(value) ||
    !Array.isArray(value.samples) ||
    value.samples.length > SAMPLE_LIMIT ||
    !value.samples.every(validSample) ||
    !validSources(value.sourceChanges, value.seconds)
  )
    return false;
  return (
    validSampleOrder(value.samples, value.seconds, value.distanceKm) &&
    (value.measuredSeconds === undefined ||
      (nonnegative(value.measuredSeconds) && value.measuredSeconds <= value.seconds))
  );
}

function validSampleOrder(samples: RideSample[], seconds: number, distanceKm: number): boolean {
  let previous = -1;
  let distance = 0;
  for (const sample of samples) {
    if (
      sample.seconds < previous ||
      sample.seconds > seconds ||
      (sample.distanceKm !== undefined &&
        (sample.distanceKm < distance || sample.distanceKm > distanceKm + 0.000001))
    )
      return false;
    previous = sample.seconds;
    distance = sample.distanceKm ?? distance;
  }
  return true;
}

function validSample(value: unknown): value is RideSample {
  return (
    object(value) &&
    nonnegative(value.seconds) &&
    nonnegative(value.target) &&
    (value.signalBreak === undefined || typeof value.signalBreak === "boolean") &&
    (value.intervalIndex === undefined ||
      (nonnegative(value.intervalIndex) &&
        Number.isInteger(value.intervalIndex) &&
        value.intervalIndex < WORKOUT_LIMITS.steps)) &&
    (value.intervalName === undefined ||
      (typeof value.intervalName === "string" && value.intervalName.length <= 100)) &&
    (value.heartRate === undefined || value.heartRate === null || nonnegative(value.heartRate)) &&
    (value.distanceKm === undefined || nonnegative(value.distanceKm)) &&
    (value.grade === undefined || finite(value.grade)) &&
    (value.resistance === undefined || nonnegative(value.resistance)) &&
    [value.watts, value.cadence, value.speed].every((metric) => metric === null || finite(metric))
  );
}

function parse(value: string | null): unknown {
  try {
    return JSON.parse(value ?? "null");
  } catch {
    return null;
  }
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function nonnegative(value: unknown): value is number {
  return finite(value) && value >= 0;
}

function timestamp(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

/** Validate the whole backup before one atomic localStorage write. Existing recovery always wins. */
export function importRideBackup(json: string): {
  imported: number;
  total: number;
  recovered: boolean;
} {
  if (json.length > BACKUP_BYTE_LIMIT) throw new Error("Ride backups must be smaller than 20 MB.");
  const value: unknown = JSON.parse(json);
  if (
    !object(value) ||
    value.version !== 2 ||
    !Array.isArray(value.rides) ||
    value.rides.length > RIDE_HISTORY_LIMIT ||
    !value.rides.every(validRecord)
  )
    throw new Error("Choose a valid Open Trainer ride backup (version 2, up to 100 rides).");
  const checkpoint =
    value.checkpoint === null || value.checkpoint === undefined
      ? null
      : decodeCheckpoint(value.checkpoint);
  if (value.checkpoint !== null && value.checkpoint !== undefined && !checkpoint)
    throw new Error("The backup contains an invalid recovery checkpoint.");
  const store = readStore();
  const incoming: RideRecord[] = value.rides;
  const merged = new Map(store.rides.map((record) => [record.startedAt, record]));
  for (const record of incoming) {
    const existing = merged.get(record.startedAt);
    if (store.checkpoint?.record.startedAt === record.startedAt) continue;
    if (
      !existing ||
      record.seconds > existing.seconds ||
      (record.seconds === existing.seconds && record.completed && !existing.completed)
    ) {
      merged.set(record.startedAt, record);
    }
  }
  const existingRecoveryRecord = checkpoint ? merged.get(checkpoint.record.startedAt) : undefined;
  const recovered =
    !store.checkpoint &&
    Boolean(checkpoint) &&
    !existingRecoveryRecord?.completed &&
    (existingRecoveryRecord?.seconds ?? 0) <= (checkpoint?.record.seconds ?? 0);
  if (recovered) store.checkpoint = checkpoint;
  store.rides = newestRides([...merged.values()], store.checkpoint?.record);
  const imported = store.rides.filter(
    (record) => incoming.includes(record) || (recovered && record === checkpoint?.record),
  ).length;
  writeStore(store);
  return { imported, total: store.rides.length, recovered };
}

export function deleteRide(startedAt: string): void {
  const store = readStore();
  if (store.checkpoint?.record.startedAt === startedAt)
    throw new Error("Recover or archive the unfinished ride before deleting it.");
  store.rides = store.rides.filter((record) => record.startedAt !== startedAt);
  writeStore(store);
}

export function rideStorageInfo(): {
  bytes: number;
  rides: number;
  samples: number;
  limit: number;
} {
  const store = readStore();
  return {
    bytes: new Blob([localStorage.getItem(KEY) ?? ""]).size,
    rides: store.rides.length,
    samples: store.rides.reduce((total, record) => total + record.samples.length, 0),
    limit: RIDE_HISTORY_LIMIT,
  };
}

function validSources(value: unknown, seconds: number): boolean {
  if (value === undefined) return true;
  if (!Array.isArray(value) || value.length > SAMPLE_LIMIT) return false;
  let previous = -1;
  return value.every((change) => {
    if (
      !object(change) ||
      !nonnegative(change.seconds) ||
      change.seconds < previous ||
      change.seconds > seconds ||
      !object(change.sources)
    )
      return false;
    previous = change.seconds;
    const sources = change.sources;
    return [sources.power, sources.cadence, sources.heartRate].every(
      (source) =>
        object(source) &&
        ["trainer", "external", "none"].includes(String(source.source)) &&
        (source.sensorName === null ||
          (typeof source.sensorName === "string" && source.sensorName.length <= 200)) &&
        (source.simulator === null || typeof source.simulator === "boolean"),
    );
  });
}
