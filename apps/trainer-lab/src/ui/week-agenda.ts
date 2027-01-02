import { createSession, isSessionId, sessionById } from "../sessions";
import type { Day, PlannedRide, TrainingWeek } from "../training-week";
import { createWorkout, WORKOUT_OPTIONS } from "../workout";
import { byId, text } from "./dom";
import { miniProfile } from "./workout-profile";

export function localDay(): number {
  return (new Date().getDay() + 6) % 7;
}

function rideName(ride: PlannedRide): string {
  if (isSessionId(ride.preset)) return sessionById(ride.preset).name;
  return WORKOUT_OPTIONS.find((item) => item.id === ride.preset)?.name ?? ride.preset;
}

export function rideLabel(day: Day | undefined): string {
  return day?.type === "ride" ? `${rideName(day)} · ${day.minutes} min` : "Rest";
}

function restCue(days: Day[], index: number): string {
  const next = [...days.slice(index + 1), ...days.slice(0, index)].find(
    (day) => day.type === "ride",
  );
  return next
    ? `Next ride · ${next.day.toUpperCase()} · ${rideLabel(next)}`
    : "Your week is clear. Edit the week to add a ride.";
}

function dayCard(day: Day, today: boolean): HTMLButtonElement {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "button subtle ride-card";
  const label = document.createElement("small");
  label.textContent = day.day.toUpperCase() + (today ? " · TODAY" : "");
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
  time.textContent = `${day.minutes} min`;
  // Random mixes get their actual interval shape only when loaded.
  if (day.variant === "classic") {
    const ride = isSessionId(day.preset)
      ? createSession(day.preset)
      : createWorkout(day.preset, day.minutes, 100);
    card.append(miniProfile(ride));
  } else time.textContent += " · " + day.variant;
  card.append(time);
  return card;
}

export function showAgenda(
  plan: TrainingWeek,
  today: number,
  setup: (day: PlannedRide) => void,
): void {
  const action = byId("week-setup", HTMLButtonElement);
  const cards = plan.days.map((day, i) => {
    const card = dayCard(day, i === today);
    card.onclick = () => select(i);
    return card;
  });
  function select(index: number): void {
    const day = plan.days[index];
    if (!day) return;
    cards.forEach((card, i) => card.setAttribute("aria-pressed", String(i === index)));
    const current = index === today;
    const weekday =
      ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][index] ??
      day.day;
    text("week-when", (current ? "TODAY · " : "") + weekday.toUpperCase());
    text("week-title", day.type === "ride" ? rideLabel(day) : "Rest day");
    action.hidden = day.type === "rest";
    if (day.type === "rest") {
      action.onclick = null;
      text("week-cue", restCue(plan.days, index));
      return;
    }
    const cue = isSessionId(day.preset)
      ? sessionById(day.preset).cue
      : WORKOUT_OPTIONS.find((item) => item.id === day.preset)?.description;
    text("week-cue", day.purpose ?? cue ?? plan.review);
    action.textContent = current ? "Set up today’s ride →" : "Set up ride →";
    action.title = current
      ? "Check your workout before starting"
      : "Ride today without changing your schedule";
    action.onclick = () => setup(day);
  }
  byId("week-strip").replaceChildren(...cards);
  select(today);
}
