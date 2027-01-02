import type { RideRecord } from "../ride";
import { rideOutcome } from "../ride-plan";
import { trainerLog, pinRide } from "../services";
import { createSession, isSessionId, sessionById } from "../sessions";
import type { Day, PlannedRide, TrainingWeek } from "../training-week";
import { createWorkout, WORKOUT_OPTIONS } from "../workout";
import { spiceWorkout } from "../workout-spice";
import {
  localDate,
  recordingsFor,
  rideName,
  shiftDate,
  shortDate,
  slotKey,
} from "../week-calendar";
import { chooseRecording } from "./completion-picker";
import { rideScore } from "./ride-score";
import { byId, text } from "./dom";
import { miniProfile } from "./workout-profile";

export function rideLabel(day: Day | undefined): string {
  return day?.type === "ride" ? `${rideName(day)} · ${day.minutes} min` : "Rest";
}

export function dayStamp(day: Day, date: string, today: boolean): HTMLElement {
  const stamp = document.createElement("time");
  stamp.dateTime = date;
  stamp.title = new Date(date + "T12:00:00").toLocaleDateString(undefined, { dateStyle: "full" });
  const number = document.createElement("span");
  number.textContent = date.slice(-2);
  stamp.append(number, " " + day.day.toUpperCase());
  if (today) {
    const marker = document.createElement("b");
    marker.textContent = "Today";
    stamp.append(marker);
  }
  return stamp;
}

export function dayProfile(day: PlannedRide): HTMLElement {
  const profile = isSessionId(day.preset)
    ? createSession(day.preset)
    : createWorkout(day.preset, day.minutes, 100);
  const mix =
    day.variant !== "classic" && !isSessionId(day.preset)
      ? spiceWorkout(profile, day.preset, 1, day.variant)
      : profile;
  return miniProfile(mix);
}

function dayCard(
  day: Day,
  date: string,
  today: boolean,
  setup: (day: PlannedRide) => void,
): HTMLElement {
  const card = document.createElement("article");
  card.className = "calendar-day";
  const label = dayStamp(day, date, today);
  if (today) card.setAttribute("aria-current", "date");
  const name = document.createElement("strong");
  card.append(label, name);
  if (day.type === "rest") {
    card.classList.add("rest");
    name.textContent = "Rest";
    return card;
  }
  name.textContent = rideName(day);
  const time = document.createElement("span");
  time.className = "ride-detail";
  time.textContent = `${day.minutes} min` + (day.variant === "classic" ? "" : " · " + day.variant);
  const cue = document.createElement("span");
  cue.className = "week-purpose";
  cue.textContent =
    day.purpose ??
    (isSessionId(day.preset)
      ? sessionById(day.preset).cue
      : (WORKOUT_OPTIONS.find((o) => o.id === day.preset)?.description ?? ""));
  const load = document.createElement("button");
  load.type = "button";
  load.className = "button load-day " + (today ? "primary" : "subtle");
  load.textContent = "Load ride";
  load.setAttribute("aria-label", "Load ride · " + day.day.toUpperCase() + " · " + rideName(day));
  load.onclick = () => setup(day);
  card.append(time, dayProfile(day), cue, load);
  return card;
}

function recordedDate(ride: RideRecord): string {
  return shortDate(localDate(new Date(ride.startedAt)));
}

function showCompletion(
  card: HTMLElement,
  day: PlannedRide,
  ride: RideRecord,
  openRecord?: (id: string) => void,
): void {
  card.classList.add("completed");
  const cue = card.querySelector(".week-purpose");
  if (!cue) return;
  const label =
    (rideOutcome(ride) === "Workout complete" ? "✓ Completed" : "✓ With skips") +
    " · " +
    recordedDate(ride);
  if (openRecord) {
    const link = document.createElement("button");
    link.type = "button";
    link.className = "text-button view-day";
    const load = card.querySelector(".load-day");
    if (load) {
      load.classList.replace("primary", "subtle");
      load.textContent = "Ride again";
      load.setAttribute(
        "aria-label",
        "Ride again · " + day.day.toUpperCase() + " · " + rideName(day),
      );
    }
    link.textContent = label + " ↗";
    link.setAttribute(
      "aria-label",
      label + " ↗ · View recording · " + day.day.toUpperCase() + " · " + ride.name,
    );
    link.onclick = () => openRecord(ride.startedAt);
    cue.replaceChildren(link);
  } else cue.textContent = label;
  cue.append(rideScore(ride));
}

function offerCompletion(
  card: HTMLElement,
  button: HTMLButtonElement,
  day: PlannedRide,
  date: string,
  choices: RideRecord[],
  change: (ride: RideRecord) => Promise<void>,
): void {
  const cue = card.querySelector(".week-purpose");
  const single = choices.length === 1 ? choices[0] : undefined;
  if (single) {
    cue?.replaceChildren("Saved ride", rideScore(single));
    button.textContent = "Mark complete · " + recordedDate(single);
    button.onclick = () => change(single);
    return;
  }
  cue?.replaceChildren(String(choices.length) + " matching rides");
  button.textContent = "Mark complete";
  button.setAttribute("aria-haspopup", "dialog");
  button.onclick = () =>
    chooseRecording(shortDate(date) + " · " + rideLabel(day), choices, (ride) => void change(ride));
}

export function showAgenda(
  plan: TrainingWeek,
  monday: string,
  today: number,
  setup: (day: PlannedRide) => void,
  onPin?: () => void,
  openRecord?: (startedAt: string) => void,
): void {
  const records = trainerLog();
  let complete = 0;
  let total = 0;
  let next: PlannedRide | undefined;
  const cards = plan.days.map((day, i) => {
    const date = shiftDate(monday, i);
    const card = dayCard(day, date, i === today, setup);
    if (day.type === "rest") return card;
    total++;
    const match = recordingsFor(records, monday, day);
    if (i >= today && !match?.pinned) next ??= day;
    if (!match) return card;
    const button = document.createElement("button");
    button.className = "text-button pin-ride";
    const change = async (ride: RideRecord): Promise<void> => {
      if (!card.isConnected || button.disabled) return;
      button.disabled = true;
      const success = await pinRide(
        ride.startedAt,
        match.pinned ? undefined : slotKey(monday, day),
      );
      button.disabled = false;
      if (!byId("week-strip").contains(card)) return;
      if (success) {
        showAgenda(plan, monday, today, setup, onPin, openRecord);
        onPin?.();
        byId("week-strip").children[i]?.querySelector<HTMLButtonElement>(".pin-ride")?.focus();
      }
      text(
        "week-status",
        success
          ? match.pinned
            ? "Completion undone. Your ride is still in Past rides."
            : shortDate(date) + " workout marked complete."
          : "Could not update your ride. Reload and try again.",
      );
    };
    if (match.pinned) {
      complete++;
      showCompletion(card, day, match.ride, openRecord);
      button.textContent = "Undo completion";
      button.onclick = () => change(match.ride);
    } else {
      offerCompletion(card, button, day, date, match.choices, change);
    }
    button.setAttribute(
      "aria-label",
      button.textContent + " · " + day.day.toUpperCase() + " · " + rideName(day),
    );
    card.append(button);
    return card;
  });
  byId("week-strip").replaceChildren(...cards);
  byId("week-progress").style.setProperty("--completion", String(total ? complete / total : 0));
  text("week-progress", total ? `${complete} of ${total} rides complete` : "Rest week");
  let cue = "Edit your week to schedule a ride.";
  if (total && complete === total) cue = plan.review;
  else if (total && (!next || (today < 0 && monday < localDate())))
    cue = "Load any unfinished ride when it suits you.";
  else if (next) {
    cue =
      plan.days[today] === next
        ? "Load today’s ride to review your targets."
        : "Next ride · " + next.day.toUpperCase() + " · " + rideLabel(next);
  }
  text("week-cue", cue);
}
