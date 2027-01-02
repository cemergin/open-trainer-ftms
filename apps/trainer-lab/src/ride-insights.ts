import type { RideRecord } from "./ride";

export interface IntervalResult {
  index: number;
  name: string;
  start: number;
  end: number;
  measured: number;
  watts: number | null;
  cadence: number | null;
  heart: number | null;
}

export function intervals(record: RideRecord): IntervalResult[] {
  const rows: IntervalResult[] = [];
  let previous = 0,
    cadenceTime = 0,
    pulseTime = 0;
  for (const sample of record.samples) {
    const start = previous;
    previous = sample.seconds;
    const delta = previous - start;
    if (sample.intervalIndex === undefined || delta <= 0 || delta > 5) continue;
    let row = rows.at(-1);
    if (row?.index !== sample.intervalIndex) {
      cadenceTime = pulseTime = 0;
      row = {
        index: sample.intervalIndex,
        name: sample.intervalName ?? "Interval",
        start,
        end: previous,
        measured: 0,
        watts: null,
        cadence: null,
        heart: null,
      };
      rows.push(row);
    }
    row.end = previous;
    if (sample.watts !== null) {
      row.watts =
        ((row.watts ?? 0) * row.measured + Math.max(0, sample.watts) * delta) /
        (row.measured + delta);
      row.measured += delta;
    }
    if (sample.cadence !== null && sample.cadence >= 0) {
      row.cadence =
        ((row.cadence ?? 0) * cadenceTime + sample.cadence * delta) / (cadenceTime + delta);
      cadenceTime += delta;
    }
    if (sample.heartRate && sample.heartRate > 0) {
      row.heart = ((row.heart ?? 0) * pulseTime + sample.heartRate * delta) / (pulseTime + delta);
      pulseTime += delta;
    }
  }
  return rows;
}

function changed(record: RideRecord, metric: "heartRate" | "power"): boolean {
  const changes = record.sourceChanges ?? [];
  const first = changes[0]?.sources[metric];
  return changes.some(({ sources }) => {
    const value = sources[metric];
    return (
      first?.source !== value.source ||
      first.sensorName !== value.sensorName ||
      first.simulator !== value.simulator
    );
  });
}

// Whole-second means from irregular samples. Never bridge missing readings or
// backfill a recording gap. Short or incomplete rides get no load estimate.
export function powerSummary(
  record: RideRecord,
  ftp?: number,
): { weighted: number; factor?: number; load?: number } | null {
  const duration = Math.floor(record.seconds);
  if (duration < 600 || duration > 86400 || changed(record, "power")) return null;
  const watts = new Float64Array(duration);
  let start = 0;
  for (const sample of record.samples) {
    const end = Math.min(sample.seconds, duration);
    if (end <= start) continue;
    if (sample.watts === null || sample.seconds - start > 5) return null;
    while (start < end) {
      const second = Math.floor(start);
      const until = Math.min(end, second + 1);
      watts[second] = (watts[second] ?? 0) + Math.max(0, sample.watts) * (until - start);
      start = until;
    }
  }
  if (start < duration) return null;
  let total = 0,
    sum = 0;
  for (let i = 0; i < duration; i++) {
    sum += (watts[i] ?? 0) - (watts[i - 30] ?? 0);
    if (i >= 29) total += (sum / 30) ** 4;
  }
  const weighted = (total / (duration - 29)) ** 0.25;
  if (!ftp) return { weighted };
  const factor = weighted / ftp;
  return { weighted, factor, load: 100 * (duration / 3600) * factor ** 2 };
}

// Only compare two complete halves of the same steady effort.
export function efficiencyChange(record: RideRecord): number | null {
  if (record.seconds < 1200 || changed(record, "power") || changed(record, "heartRate"))
    return null;
  const split = record.seconds / 2;
  let start = 0,
    firstWatts = 0,
    firstPulse = 0,
    lastWatts = 0,
    lastPulse = 0;
  for (const sample of record.samples) {
    const seconds = sample.seconds - start;
    if (seconds <= 0) continue;
    if (!sample.heartRate || sample.watts === null || seconds > 5) return null;
    const first = Math.min(seconds, Math.max(0, split - start));
    const watts = Math.max(0, sample.watts);
    firstWatts += first * watts;
    firstPulse += first * sample.heartRate;
    lastWatts += (seconds - first) * watts;
    lastPulse += (seconds - first) * sample.heartRate;
    start = sample.seconds;
  }
  if (
    start < Math.floor(record.seconds) ||
    !firstWatts ||
    !lastPulse ||
    Math.abs(lastWatts - firstWatts) > firstWatts * 0.1
  )
    return null;
  return 100 * (1 - lastWatts / lastPulse / (firstWatts / firstPulse));
}
