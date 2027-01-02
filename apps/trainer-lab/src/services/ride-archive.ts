import type { RideRecord, RideSample } from "../ride";
import type { RideCheckpoint, RideStore } from "./storage";

// Keep summaries cheap to open. Sample chunks are fetched only for recovery,
// analysis, ghosts and export. An append rewrites at most one partial chunk.
const CHUNK = 128;
const STORES = ["metadata", "rides", "samples"];
interface Summary {
  record: RideRecord;
  count: number;
  bytes: number;
  hasDistance: boolean;
}
interface Metadata {
  revision: number;
  checkpoint: (Omit<RideCheckpoint, "record"> & { startedAt: string }) | null;
}

function request<T>(job: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    job.onsuccess = () => resolve(job.result);
    job.onerror = () => reject(job.error ?? new Error("Ride storage unavailable."));
  });
}

function completed(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("Ride save aborted."));
  });
}

function traceKey(id: string): IDBKeyRange {
  return IDBKeyRange.bound([id, 0], [id, Infinity]);
}

function metadata(transaction: IDBTransaction): Promise<Metadata | undefined> {
  return request(
    transaction.objectStore("metadata").get("current") as IDBRequest<Metadata | undefined>,
  );
}

function recovery(checkpoint: RideCheckpoint | null): Metadata["checkpoint"] {
  if (!checkpoint) return null;
  const { record, ...details } = checkpoint;
  return { ...details, startedAt: record.startedAt };
}

function writeTrace(transaction: IDBTransaction, record: RideRecord, old?: Summary): Summary {
  const { startedAt, samples } = record;
  // A metadata-only edit (e.g. perceived effort) retains the stored samples.
  if (samples === old?.record.samples) return { ...old, record };
  const trace = transaction.objectStore("samples");
  const append =
    old &&
    old.count === old.record.samples.length &&
    old.count <= samples.length &&
    old.record.samples.every((sample, i) => sample === samples[i]);
  if (!append && old) trace.delete(traceKey(startedAt));
  const offset = append ? old.count : 0;
  for (let i = offset - (offset % CHUNK); i < samples.length; i += CHUNK)
    trace.put(samples.slice(i, i + CHUNK), [startedAt, i]);
  const newSamples = samples.slice(offset);
  return {
    record,
    count: samples.length,
    bytes: (append ? old.bytes : 0) + new Blob([JSON.stringify(newSamples)]).size - 2,
    hasDistance:
      Boolean(append && old.hasDistance) || newSamples.some((s) => s.distanceKm !== undefined),
  };
}

function writeSummaries(
  transaction: IDBTransaction,
  previous: Map<string, Summary>,
  rides: RideRecord[],
): Map<string, Summary> {
  const next = new Map<string, Summary>();
  const summaries = transaction.objectStore("rides");
  for (const record of rides) {
    const old = previous.get(record.startedAt);
    if (record === old?.record) next.set(record.startedAt, old);
    else {
      const item = writeTrace(transaction, record, old);
      summaries.put({ ...item, record: { ...record, samples: [] } }, record.startedAt);
      next.set(record.startedAt, item);
    }
  }
  for (const id of previous.keys())
    if (!next.has(id)) {
      summaries.delete(id);
      transaction.objectStore("samples").delete(traceKey(id));
    }
  return next;
}

function checkRevision(expected: number, current: Metadata | undefined): void {
  if ((current?.revision ?? 0) !== expected)
    throw new Error("Ride history changed in another tab. Reload to see the latest version.");
}

export class RideArchive {
  #revision = 0;
  #summaries = new Map<string, Summary>();
  constructor(private readonly db: IDBDatabase) {
    db.onversionchange = () => db.close();
  }

  async check(): Promise<void> {
    checkRevision(this.#revision, await metadata(this.db.transaction("metadata")));
  }

  async read(): Promise<RideStore | null> {
    const transaction = this.db.transaction(STORES);
    const [state, summaries] = await Promise.all([
      metadata(transaction),
      request(transaction.objectStore("rides").getAll() as IDBRequest<Summary[]>),
    ]);
    if (!state) return null;
    this.#revision = state.revision;
    this.#summaries = new Map(summaries.map((item) => [item.record.startedAt, item]));
    let checkpoint: RideCheckpoint | null = null;
    if (state.checkpoint) {
      const { startedAt, ...details } = state.checkpoint;
      const active = this.#summaries.get(startedAt);
      if (!active) throw new Error("Missing ride recovery.");
      active.record = await this.full(active.record);
      checkpoint = { ...details, record: active.record };
    }
    return { version: 2, rides: summaries.map((item) => item.record), checkpoint };
  }

  async full(record: RideRecord): Promise<RideRecord> {
    const summary = this.#summaries.get(record.startedAt);
    if (!summary || record.samples.length || !summary.count) return record;
    const transaction = this.db.transaction(["metadata", "samples"]);
    const [current, parts] = await Promise.all([
      metadata(transaction),
      request(
        transaction.objectStore("samples").getAll(traceKey(record.startedAt)) as IDBRequest<
          RideSample[][]
        >,
      ),
    ]);
    checkRevision(this.#revision, current);
    const samples = parts.flat();
    if (samples.length !== summary.count) throw new Error("Incomplete ride recording.");
    return { ...record, samples };
  }

  async write(store: RideStore): Promise<void> {
    const expected = this.#revision;
    const transaction = this.db.transaction(STORES, "readwrite");
    const done = completed(transaction);
    try {
      const current = await metadata(transaction);
      checkRevision(expected, current);
      const next = writeSummaries(transaction, this.#summaries, store.rides);
      const revision = this.#revision + 1;
      transaction
        .objectStore("metadata")
        .put({ revision, checkpoint: recovery(store.checkpoint) }, "current");
      await done;
      this.#revision = revision;
      this.#summaries = next;
    } catch (error) {
      // A synchronous cloning failure must roll back earlier operations too.
      try {
        transaction.abort();
      } catch {
        /* Already aborted. */
      }
      await done.catch(() => undefined);
      throw error;
    }
  }

  hasDistance(record: RideRecord): boolean {
    return this.#summaries.get(record.startedAt)?.hasDistance ?? false;
  }

  get totals(): { bytes: number; samples: number } {
    let bytes = 0,
      samples = 0;
    for (const item of this.#summaries.values()) {
      bytes += item.bytes;
      samples += item.count;
    }
    return { bytes, samples };
  }
}

export async function openRideArchive(): Promise<RideArchive> {
  const opening = indexedDB.open("open-trainer:rides", 1);
  opening.onupgradeneeded = () => {
    for (const name of STORES) opening.result.createObjectStore(name);
  };
  return new RideArchive(await request(opening));
}
