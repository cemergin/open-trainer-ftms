import type { RideRecord } from "./ride";
import { createSession, isSessionId, sessionById } from "./sessions";
import {
  days,
  durations,
  sessionDay,
  type Weekday,
  type TrainingWeek,
  type PlannedRide,
} from "./training-week";
import { workoutKey } from "./personal-best";
import { spiceWorkout } from "./workout-spice";
import { WORKOUT_OPTIONS, createWorkout, type Workout } from "./workout";

// Keep calendar keys in the rider's time zone, even across DST or New Year.
export function localDate(date = new Date()): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export function shiftDate(key: string, offset: number): string {
  const date = new Date(key + "T12:00:00");
  date.setDate(date.getDate() + offset);
  return localDate(date);
}
export function localDay(date = new Date()): number {
  return (date.getDay() + 6) % 7;
}
export function mondayOf(date: string): string {
  return shiftDate(date, -localDay(new Date(date + "T12:00:00")));
}
export function thisMonday(): string {
  return mondayOf(localDate());
}
export function shortDate(key: string): string {
  return new Date(key + "T12:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}
export function rideName(ride: PlannedRide): string {
  if (isSessionId(ride.preset)) return sessionById(ride.preset).name;
  return WORKOUT_OPTIONS.find((item) => item.id === ride.preset)?.name ?? ride.preset;
}
export function slotKey(monday: string, ride: PlannedRide): string {
  return [shiftDate(monday, days.indexOf(ride.day)), ride.preset, ride.minutes, ride.variant].join(
    "/",
  );
}
export function matchesPlan(day: PlannedRide, workout: Workout): boolean {
  if (workout.seconds !== day.minutes * 60) return false;
  if (isSessionId(day.preset)) return workout.sessionId === day.preset;
  if (workout.spice)
    return workout.spice.mode === day.preset && (workout.spice.level ?? "spicy") === day.variant;
  return day.variant === "classic" && rideName(day) === workout.name;
}

export function recordedWeek(ride: RideRecord): string {
  return mondayOf(localDate(new Date(ride.startedAt)));
}
export function plannedWeek(ride: RideRecord): string | undefined {
  const date = ride.plannedSlot?.slice(0, 10);
  return date && localDate(new Date(date + "T12:00:00")) === date ? mondayOf(date) : undefined;
}
export function pinnedRide(records: readonly RideRecord[], slot: string): RideRecord | undefined {
  return records.find((r) => !r.simulator && r.completed && r.plannedSlot === slot);
}
function unpinnedWorkout(record: RideRecord, monday: string): Workout | undefined {
  if (record.simulator || !record.completed || record.plannedSlot || !record.plan) return;
  return recordedWeek(record) === monday ? record.plan : undefined;
}
export function availableSlots(
  record: RideRecord,
  monday: string,
  week: TrainingWeek | null,
  records: readonly RideRecord[],
): PlannedRide[] {
  if (!week) return [];
  const plan = unpinnedWorkout(record, monday);
  if (!plan) return [];
  return week.days.filter(
    (day): day is PlannedRide =>
      day.type === "ride" && matchesPlan(day, plan) && !pinnedRide(records, slotKey(monday, day)),
  );
}

export function recordingsFor(
  records: readonly RideRecord[],
  monday: string,
  day: PlannedRide,
): { pinned: true; ride: RideRecord } | { pinned: false; choices: RideRecord[] } | undefined {
  const pinned = pinnedRide(records, slotKey(monday, day));
  if (pinned) return { ride: pinned, pinned: true };
  const choices = records.filter((record) => {
    const plan = unpinnedWorkout(record, monday);
    return plan && matchesPlan(day, plan);
  });
  return choices.length ? { choices, pinned: false } : undefined;
}

// Only built-in plans with a supported duration can round-trip through a week.
// Edited intervals and imported workouts are still available through Ride again.
export function repeatableDay(workout: Workout, day: Weekday): PlannedRide | undefined {
  if (!workout.seconds) return;
  const baseWatts = workout.referenceWatts ?? 100;
  if (!Number.isInteger(baseWatts) || baseWatts < 25 || baseWatts > 600) return;
  if (workout.sessionId) {
    const fixed = sessionDay(day, workout.sessionId);
    if (workoutKey(workout) === workoutKey(createSession(workout.sessionId, baseWatts)))
      return fixed;
    return;
  }
  const minutes = workout.seconds / 60;
  const preset =
    workout.spice?.mode ?? WORKOUT_OPTIONS.find((item) => item.name === workout.name)?.id;
  if (
    !preset ||
    preset === "free" ||
    !durations.some((m) => m === minutes) ||
    !workout.referenceWatts
  )
    return;
  const base = createWorkout(preset, minutes, workout.referenceWatts);
  const variant = workout.spice ? (workout.spice.level ?? "spicy") : "classic";
  const expected = workout.spice
    ? spiceWorkout(base, preset, workout.spice.variation, workout.spice.level)
    : base;
  if (workoutKey(workout) !== workoutKey(expected)) return;
  return { type: "ride", day, preset, minutes, variant, referenceWatts: "auto" };
}
