import { medals, replay } from "./personal-best";
import { rideOutcome } from "./ride-plan";
import { SIGNAL_WINDOW_MS } from "./ride-signal";
import type { RideRecord } from "./ride";
import { localDate, shiftDate, thisMonday } from "./week-calendar";

export const efforts = [5, 60, 300, 1200] as const;
export interface RecordedEffort {
  startedAt: string;
  date: string;
  name: string;
}

export interface Best extends RecordedEffort {
  watts: number;
}

// Each reading represents the elapsed interval since its predecessor.
// Integrate both edges of the time window, including fractional seconds.
export function bestPower(ride: RideRecord, duration: number): number | null {
  if (!Number.isFinite(duration) || duration <= 0) return null;
  let start = 0,
    previous = 0,
    left = 0,
    energy = 0,
    best: number | null = null;
  for (const [i, sample] of ride.samples.entries()) {
    const dt = sample.seconds - previous;
    previous = sample.seconds;
    if (sample.watts === null || sample.signalBreak || dt * 1000 > SIGNAL_WINDOW_MS || dt <= 0) {
      start = previous;
      left = i + 1;
      energy = 0;
      continue;
    }
    const watts = Math.max(0, sample.watts);
    energy += watts * dt;
    const edge = previous - duration;
    while (start < edge) {
      const head = ride.samples[left];
      if (!head) break;
      // A peak can also end between readings, when its left edge meets
      // a sample boundary. Remove just the unused tail of this reading.
      best = Math.max(best ?? 0, (energy - (edge - start) * watts) / duration);
      const until = Math.min(head.seconds, edge);
      energy -= Math.max(0, head.watts ?? 0) * (until - start);
      start = until;
      if (start === head.seconds) left++;
    }
    if (start <= edge) best = Math.max(best ?? 0, energy / duration);
  }
  return best === null ? null : Math.round(best);
}
export function calendarSummary(): {
  monday: string;
  seconds: number;
  count: number;
  best: number;
}[] {
  const monday = thisMonday();
  return Array.from({ length: 8 }, (_, i) => ({
    monday: shiftDate(monday, 7 * (i - 7)),
    seconds: 0,
    count: 0,
    best: 0,
  }));
}
export class Progress {
  readonly awards = new Map<string, RecordedEffort>();
  readonly weeks = calendarSummary();
  readonly bests = new Map<number, Best>();
  seconds = 0;
  count = 0;
  distance = 0;
  add(record: RideRecord): void {
    if (record.simulator || record.seconds <= 0) return;
    const date = localDate(new Date(record.startedAt));
    const source = { date, startedAt: record.startedAt, name: record.name };
    const week = this.weeks.filter((w) => w.monday <= date).at(-1);
    const active = week && date < shiftDate(week.monday, 7) ? week : undefined;
    if (active) {
      active.seconds += record.seconds;
      active.count++;
    }
    this.count++;
    this.seconds += record.seconds;
    this.distance += record.distanceKm;
    // Sensor swaps can introduce a step in watts unrelated to the rider.
    const sources = new Set(record.sourceChanges?.map((s) => JSON.stringify(s.sources.power)));
    if (sources.size > 1 || record.sourceChanges?.some((s) => s.sources.power.simulator)) return;
    if (rideOutcome(record) === "Workout complete") {
      const race = replay(record);
      for (const medal of medals) {
        const earned = this.awards.get(medal.name);
        if (
          (!earned || Date.parse(record.startedAt) < Date.parse(earned.startedAt)) &&
          medal.earned(race)
        )
          this.awards.set(medal.name, source);
      }
    }
    for (const duration of efforts) {
      if (record.seconds < duration) break;
      const watts = bestPower(record, duration);
      if (!watts) continue;
      if (duration === 300 && active) active.best = Math.max(active.best, watts);
      if (watts > (this.bests.get(duration)?.watts ?? 0))
        this.bests.set(duration, { watts, ...source });
    }
  }
}
