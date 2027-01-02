import { rideOutcome } from "../ride-plan";
import { trainerLog, pinRide } from "../services";
import { createSession, isSessionId, sessionById } from "../sessions";
import type { Day, PlannedRide, TrainingWeek } from "../training-week";
import { createWorkout, WORKOUT_OPTIONS } from "../workout";
import { spiceWorkout } from "../workout-spice";
import { localDate, recordingFor, rideName, shiftDate, shortDate, slotKey } from "../week-calendar";
import { byId, text } from "./dom";
import { miniProfile } from "./workout-profile";

export function rideLabel(day: Day | undefined): string {
  return day?.type === "ride" ? `${rideName(day)} · ${day.minutes} min` : "Rest";
}

function dayCard(
  day: Day,
  date: string,
  today: boolean,
  setup: (day: PlannedRide) => void,
): HTMLElement {
  const card = document.createElement("article");
  card.className = "ride-card";
  const label = document.createElement("small");
  label.textContent =
    day.day.toUpperCase() + " " + date.slice(-2).replace(/^0/, "") + (today ? " · TODAY" : "");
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
  const profile = isSessionId(day.preset)
    ? createSession(day.preset)
    : createWorkout(day.preset, day.minutes, 100);
  const mix =
    day.variant !== "classic" && !isSessionId(day.preset)
      ? spiceWorkout(profile, day.preset, 1, day.variant)
      : profile;
  const load = document.createElement("button");
  load.type = "button";
  load.className = "button " + (today ? "primary" : "subtle");
  load.textContent = "Load ride";
  load.setAttribute("aria-label", "Load ride · " + day.day.toUpperCase() + " · " + rideName(day));
  load.onclick = () => setup(day);
  card.append(time, miniProfile(mix), cue, load);
  return card;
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
    const match = recordingFor(records, monday, day);
    if (i >= today && !match?.pinned) next ??= day;
    if (!match) return card;
    const { ride, pinned } = match;
    const when = shortDate(localDate(new Date(ride.startedAt)));
    const button = document.createElement("button");
    if (pinned) {
      complete++;
      card.classList.add("completed");
      const cue = card.querySelector(".week-purpose");
      const label =
        (rideOutcome(ride) === "Workout complete" ? "✓ Completed" : "✓ With skips") + " · " + when;
      if (cue && openRecord) {
        const link = document.createElement("button");
        link.type = "button";
        link.className = "text-button week-purpose";
        link.textContent = label + " ↗";
        link.setAttribute(
          "aria-label",
          label + " ↗ · View recording · " + day.day.toUpperCase() + " · " + ride.name,
        );
        link.onclick = () => openRecord(ride.startedAt);
        cue.replaceWith(link);
      } else if (cue) cue.textContent = label;
    }
    button.className = "text-button pin-ride";
    button.textContent = pinned ? "Undo completion" : "Mark complete · " + when;
    button.setAttribute(
      "aria-label",
      button.textContent + " · " + day.day.toUpperCase() + " · " + ride.name,
    );
    button.onclick = async () => {
      button.disabled = true;
      const success = await pinRide(ride.startedAt, pinned ? undefined : slotKey(monday, day));
      button.disabled = false;
      if (!card.isConnected) return;
      if (success) {
        showAgenda(plan, monday, today, setup, onPin, openRecord);
        onPin?.();
        byId("week-strip").children[i]?.querySelector<HTMLButtonElement>(".pin-ride")?.focus();
      }
      text(
        "week-status",
        success
          ? pinned
            ? "Completion undone. Your ride is still in Past rides."
            : shortDate(date) + " workout marked complete."
          : "Could not update your ride. Reload and try again.",
      );
    };
    card.append(button);
    return card;
  });
  byId("week-strip").replaceChildren(...cards);
  text("week-progress", total ? `${complete} of ${total} rides complete` : "Rest week");
  let cue = "Edit your week to schedule a ride.";
  if (total && complete === total) cue = plan.review;
  else if (total && (!next || (today < 0 && monday < localDate())))
    cue = "Load any unfinished ride when it suits you.";
  else if (next) {
    cue =
      plan.days[today] === next
        ? "Load a ride to check your targets before starting."
        : "Next ride · " + next.day.toUpperCase() + " · " + rideLabel(next);
  }
  text("week-cue", cue);
}
