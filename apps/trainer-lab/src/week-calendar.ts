import type { RideRecord } from "./ride";
import { isSessionId, sessionById } from "./sessions";
import { days, type PlannedRide } from "./training-week";
import { WORKOUT_OPTIONS, type Workout } from "./workout";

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
export function localDay(): number {
  return (new Date().getDay() + 6) % 7;
}
export function thisMonday(): string {
  return shiftDate(localDate(), -localDay());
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

export function recordingFor(
  records: RideRecord[],
  monday: string,
  day: PlannedRide,
): { ride: RideRecord; pinned: boolean } | undefined {
  const slot = slotKey(monday, day);
  const eligible = records.filter((r) => r.completed && !r.simulator);
  const pinned = eligible.find((r) => r.plannedSlot === slot);
  if (pinned) return { ride: pinned, pinned: true };
  const end = shiftDate(monday, 7);
  const match = eligible.find((r) => {
    if (r.plannedSlot || !r.plan || !matchesPlan(day, r.plan)) return false;
    const date = localDate(new Date(r.startedAt));
    return date >= monday && date < end;
  });
  return match ? { ride: match, pinned: false } : undefined;
}
