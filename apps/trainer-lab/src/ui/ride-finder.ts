import { SESSIONS, createSession, type Session, type SessionId } from "../sessions";
import { loadWorkoutProfiles } from "../services";
import { WORKOUT_OPTIONS, formatTime, type Workout, type WorkoutMode } from "../workout";
import { workoutFromProfile } from "../workout-profile";
import { selectPreset } from "./workout-picker";
import { profileBar } from "./workout-profile";
import { byId, text } from "./dom";

const shapes: Record<WorkoutMode, string> = {
  endurance: "flat steady",
  intervals: "peaks bursts intervals sprints",
  recovery: "flat gentle",
  tempo: "plateau sustained",
  hills: "rolling peaks",
  mountain: "steps staircase ramp peak",
  city: "sprints bursts",
  free: "open unlimited",
};

const goals = [
  { label: "Build cardio", short: "Cardio", modes: ["endurance", "tempo", "intervals"] },
  { label: "Ride longer", short: "Longer", modes: ["endurance", "hills", "mountain"] },
  { label: "Climb stronger", short: "Climb", modes: ["hills", "mountain"] },
  { label: "Practice bursts", short: "Bursts", modes: ["city", "intervals"] },
  { label: "Take it easy", short: "Easy", modes: ["recovery", "free"] },
];
const sessionGoals: Record<SessionId, string[]> = {
  "recovery-ride": ["Take it easy"],
  social: ["Take it easy", "Ride longer"],
  base: ["Ride longer", "Build cardio"],
  "two-two": ["Practice bursts", "Build cardio"],
  "tempo-blocks": ["Build cardio", "Ride longer"],
  "sweet-spot": ["Climb stronger", "Build cardio"],
  "over-unders": ["Climb stronger", "Practice bursts"],
  "ftp-test": [],
};
const presets = WORKOUT_OPTIONS.map((item) => {
  const tags = goals.filter((g) => g.modes.includes(item.id)).map((g) => g.label);
  const keywords = [item.name, item.focus, item.description, shapes[item.id], ...tags].join(" ");
  return { ...item, tags, keywords };
});

function mountGoals(
  container: HTMLElement,
  compact: boolean,
  change: () => void,
): {
  all(): void;
  saved(): boolean;
  includes(tags: string[]): boolean;
} {
  let selected = "All";
  function select(label: string): void {
    selected = label;
    for (const button of container.querySelectorAll("button")) {
      const pressed = button.dataset.goal === label;
      button.setAttribute("aria-pressed", String(pressed));
      button.className = pressed ? "button primary" : "button subtle";
    }
  }
  for (const { label, short } of [
    { label: "All", short: "All" },
    ...goals,
    { label: "Saved", short: "Saved" },
  ]) {
    const button = document.createElement("button");
    button.type = "button";
    button.title = label;
    button.dataset.goal = label;
    button.textContent = compact ? short : label;
    button.onclick = () => {
      select(label);
      change();
    };
    container.append(button);
  }
  select("All");
  return {
    all: () => select("All"),
    saved: () => selected === "Saved",
    includes: (tags: string[]) => selected === "All" || tags.includes(selected),
  };
}

function cardContent(ride: Workout, detail: string, name = ride.name): HTMLElement[] {
  const title = document.createElement("strong");
  title.textContent = name;
  const duration = document.createElement("small");
  duration.textContent = ride.seconds === null ? "OPEN" : formatTime(ride.seconds);
  const profile = document.createElement("span");
  profile.className = "workout-profile";
  profile.setAttribute("aria-hidden", "true");
  const max = Math.max(100, ...ride.steps.flatMap((s) => [s.watts, s.endWatts ?? s.watts]));
  for (const step of ride.steps)
    profile.append(
      profileBar(step, step.watts, step.endWatts ?? step.watts, max, ride.sessionId !== "ftp-test"),
    );
  const copy = document.createElement("span");
  copy.className = "ride-detail";
  copy.textContent = detail;
  return [title, duration, profile, copy];
}

function rideCard(ride: Workout, detail: string, choose: () => void): HTMLButtonElement {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "button subtle ride-card";
  card.onclick = choose;
  card.append(...cardContent(ride, detail));
  return card;
}

export function sessionCard(session: Session, select: (id: SessionId) => void): HTMLButtonElement {
  const card = rideCard(createSession(session.id), session.set, () => select(session.id));
  card.dataset.session = session.id;
  return card;
}

function showSaved(
  results: HTMLElement,
  matches: (name: string) => boolean,
  choose: (ride: Workout) => void,
): string {
  results.replaceChildren();
  try {
    const favorites = loadWorkoutProfiles().map(workoutFromProfile);
    if (!favorites.length) return "Save a favorite in Workout studio to see it here.";
    for (const workout of favorites.filter((w) => matches(w.name))) {
      results.append(
        rideCard(workout, `Saved · ${workout.steps.length} intervals`, () => choose(workout)),
      );
    }
    return "";
  } catch {
    return "Saved workouts couldn’t be read. Presets are still available.";
  }
}

type Preset = (mode: WorkoutMode, minutes: number) => Workout;

export function mountInlineFinder(
  options: HTMLFieldSetElement,
  duration: HTMLSelectElement,
  preset: Preset,
  chooseSaved: (workout: Workout) => void,
  refresh?: () => void,
) {
  const saved = byId("saved-rides");
  const filters = mountGoals(byId("setup-goals"), true, () => {
    filter();
    refresh?.();
  });
  const cards = presets.map((item) => {
    const input = options.querySelector<HTMLInputElement>(`input[value="${item.id}"]`);
    if (!input?.parentElement) throw new Error("Missing workout choice");
    return { item, input, label: input.parentElement, key: "" };
  });
  function filter(): void {
    const favorites = filters.saved();
    options.hidden = favorites;
    saved.hidden = !favorites;
    for (const { item, label } of cards) label.hidden = !filters.includes(item.tags);
    const status = favorites
      ? showSaved(
          saved,
          () => true,
          (ride) => {
            if (!options.disabled) chooseSaved(ride);
          },
        )
      : "";
    const current = cards.find(({ input, label }) => input.checked && label.hidden);
    const hint = current
      ? "Previewing " + current.item.name + " until you choose another ride."
      : "";
    text("setup-status", [status, hint].filter(Boolean).join(" "));
    byId("setup-status").hidden = !status && !hint;
  }
  // Keep the native radio and focus stable during the ride screen's periodic renders.
  options.addEventListener("input", () => {
    if (cards.some(({ input, label }) => input.checked && label.hidden)) filters.all();
    filter();
  });
  byId("workout-editor").addEventListener("favorites-changed", () => {
    if (filters.saved()) filter();
  });
  byId("clear-custom").addEventListener("click", () => {
    filters.all();
    filter();
  });
  return (workout: Workout, control: string, power: string): void => {
    for (const card of cards) {
      const { item, input, label } = card;
      const key = [duration.value, control, power, input.checked ? workout.name : ""].join("/");
      if (key === card.key) continue;
      const ride = input.checked ? workout : preset(item.id, Number(duration.value));
      const content = cardContent(ride, item.focus, item.name);
      while (input.nextSibling) input.nextSibling.remove();
      label.append(...content);
      card.key = key;
    }
  };
}

export function mountRideFinder(
  options: HTMLFieldSetElement,
  duration: HTMLSelectElement,
  preset: Preset,
  chooseSaved: (workout: Workout) => void,
  selectSession: (id: SessionId) => void,
): void {
  const dialog = byId("ride-finder", HTMLDialogElement);
  const query = byId("ride-query", HTMLInputElement);
  const minutes = byId("ride-minutes", HTMLSelectElement);
  const results = byId("ride-results");
  const filters = mountGoals(byId("ride-goals"), false, render);
  minutes.replaceChildren(...Array.from(duration.options, (o) => o.cloneNode(true)));

  function render(): void {
    const words = query.value.toLowerCase().trim().split(/\s+/);
    const matches = (value: string): boolean =>
      words.every((word) => value.toLowerCase().includes(word));
    minutes.disabled = filters.saved();
    results.replaceChildren();
    let message = "";
    if (filters.saved()) {
      message = showSaved(results, matches, (workout) => {
        if (options.disabled) return;
        dialog.close();
        chooseSaved(workout);
      });
    } else {
      for (const item of presets) {
        if (!filters.includes(item.tags) || !matches(item.keywords)) continue;
        results.append(
          rideCard(preset(item.id, Number(minutes.value)), item.description, () => {
            if (options.disabled) return;
            dialog.close();
            selectPreset(options, duration, item.id, minutes.value);
          }),
        );
      }
      if (query.value.trim()) {
        for (const session of SESSIONS) {
          if (
            !matches([session.name, session.tags, session.level, session.set].join(" ")) ||
            !filters.includes(sessionGoals[session.id])
          )
            continue;
          results.append(
            sessionCard(session, (id) => {
              if (options.disabled) return;
              dialog.close();
              selectSession(id);
            }),
          );
          message = "Sessions keep their duration. Select to preview.";
        }
      }
    }
    const count = results.childElementCount;
    text(
      "finder-status",
      message ||
        (count
          ? `${count} ${count === 1 ? "ride" : "rides"} · Select to preview. Resistance stays unchanged.`
          : "No matches. Try a different goal or search."),
    );
  }

  query.oninput = render;
  minutes.onchange = render;
  byId("find-ride").onclick = () => {
    if (options.disabled) return;
    const power = byId("base-power", HTMLInputElement);
    if (!power.reportValidity()) return;
    filters.all();
    minutes.value = duration.value;
    query.value = "";
    render();
    dialog.showModal();
    dialog.scrollTop = 0;
    query.focus();
  };
}
