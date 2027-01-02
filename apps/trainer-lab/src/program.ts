import type { RideRecord } from "./ride";
import { rideOutcome } from "./ride-plan";
import {
  days,
  durations,
  newWeek,
  type PlannedRide,
  type TrainingWeek,
  type Weekday,
} from "./training-week";
import { isSessionId } from "./sessions";
import { shiftDate, slotKey } from "./week-calendar";

type Goal = TrainingWeek["goal"];
export const phases = ["Settle in", "Build", "Stretch", "Recover"] as const;

function spin(
  day: Weekday,
  preset: "endurance" | "recovery" | "hills" | "intervals",
  minutes: number,
): PlannedRide {
  return { type: "ride", day, preset, minutes, variant: "classic", referenceWatts: "auto" };
}

// One key session, with short easy spins on extra days. Never raise reference power.
export function programWeeks(
  monday: string,
  goal: Goal,
  selected: Weekday[],
): { monday: string; week: TrainingWeek; phase: string }[] {
  const slots = days.filter((day) => selected.includes(day));
  const first = slots[0],
    last = slots.at(-1);
  if (!first || !last || slots.length < 2 || slots.length > 4)
    throw new Error("Choose two to four ride days.");
  return phases.map((phase, i) => {
    const recover = i === 3;
    const easy = recover || goal === "easy";
    const week = newWeek(easy ? "easy" : goal, []);
    week.name = week.name + " · " + String(i + 1) + "/4 · " + phase;
    const key = easy
      ? "recovery"
      : goal === "aerobic-endurance"
        ? "endurance"
        : goal === "bursts"
          ? "intervals"
          : "hills";
    week.days = week.days.map((slot) => {
      if (slot.day === first) return spin(first, key, easy ? 15 : 20);
      if (slot.day === last)
        return spin(
          last,
          easy ? "recovery" : "endurance",
          (easy ? [15, 20, 20, 15] : [30, 40, 45])[i] ?? 15,
        );
      if (!recover && slots.includes(slot.day)) return spin(slot.day, "recovery", 15);
      return slot;
    });
    return { monday: shiftDate(monday, 7 * i), week, phase };
  });
}

export function minutesIn(week: TrainingWeek): number {
  return week.days.reduce((sum, d) => sum + (d.type === "ride" ? d.minutes : 0), 0);
}

function shorten(d: PlannedRide): PlannedRide {
  if (isSessionId(d.preset)) return d;
  const minutes = durations.filter((m) => m < d.minutes).at(-1) ?? 15;
  if (d.preset === "recovery" && d.minutes === minutes && d.variant === "classic") return d;
  return spin(d.day, "recovery", minutes);
}

export function adjustment(
  current: TrainingWeek,
  monday: string,
  records: RideRecord[],
  next: TrainingWeek | null,
): { week: TrainingWeek; reason: string } | null {
  const planned = current.days.filter((day) => day.type === "ride");
  const completed = planned.flatMap((d) => {
    const key = slotKey(monday, d);
    const match = records.find((r) => !r.simulator && r.completed && r.plannedSlot === key);
    return match ? [match] : [];
  });
  if (!completed.length) return null;
  const week = structuredClone(next ?? current);
  const hard = completed.some(
    (r) => (r.effortRating ?? 0) >= 8 || rideOutcome(r) !== "Workout complete",
  );
  const ready =
    completed.length === planned.length &&
    completed.every((r) => r.effortRating !== undefined && r.effortRating <= 6);
  if (hard) {
    const edited = week.days.map((d) => (d.type === "ride" ? shorten(d) : d));
    if (edited.every((d, i) => d === week.days[i])) return null;
    week.days = edited;
    week.name = "Easy reset";
    week.goal = "easy";
    week.review = "Would another light week help?";
    return {
      week,
      reason:
        "A ride had skips or felt like 8/10 or higher. Try easy spins on flexible days. Fixed sessions stay in place.",
    };
  }
  // Maintain an explicitly lighter week and leave fixed sessions intact.
  if (week.goal === "easy" || minutesIn(week) < minutesIn(current)) return null;
  if (!ready) {
    if (!next || minutesIn(week) <= minutesIn(current)) return null;
    week.days = week.days.map((d) => {
      if (d.type !== "ride" || d.preset !== "endurance") return d;
      const prior = planned.find((p) => p.day === d.day);
      return {
        ...d,
        minutes:
          durations.filter((m) => m <= Math.min(prior?.minutes ?? 15, d.minutes)).at(-1) ?? 15,
      };
    });
    if (minutesIn(week) >= minutesIn(next)) return null;
    return {
      week,
      reason:
        "Some rides are unfinished, unrated or above 6/10. Hold back the longer steady rides.",
    };
  }
  if (minutesIn(week) > minutesIn(current)) return null;
  const steady = week.days.find(
    (d) => d.type === "ride" && d.preset === "endurance" && d.minutes < 60,
  );
  if (steady?.type !== "ride") return null;
  const longer = durations.find((m) => m > steady.minutes);
  if (!longer || longer - steady.minutes > 10) return null;
  const extra = longer - steady.minutes;
  steady.minutes = longer;
  return {
    week,
    reason:
      "Every planned ride felt like 6/10 or easier. Try " +
      String(extra) +
      " more minutes on " +
      steady.day.toUpperCase() +
      ".",
  };
}
