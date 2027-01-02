import { createSession, SESSIONS, sessionById, type Session, type SessionId } from "../sessions";
import type { ValueRange } from "../services";
import { formatTime, trainerWatts, type Workout } from "../workout";
import { byId, text } from "./dom";
import { sessionCard } from "./ride-finder";
import "./sessions.css";

function breakdown(workout: Workout, erg: boolean, range?: ValueRange): void {
  const list = byId("session-steps");
  list.replaceChildren();
  for (const step of workout.steps) {
    const row = document.createElement("li");
    const title = document.createElement("span");
    const target = document.createElement("strong");
    title.textContent = step.name;
    target.textContent = erg ? `${trainerWatts(step.watts, range)} W` : step.effort;
    row.append(formatTime(step.seconds), title, target);
    list.append(row);
  }
}

export function mountSessions(
  choose: (workout: Workout, scroll?: boolean) => void,
  refresh: () => void,
): {
  select: (id: SessionId) => void;
  update(
    workout: Workout,
    ready: boolean,
    erg: boolean,
    range: ValueRange | undefined,
    ftp: number | undefined,
  ): void;
  valid(): boolean;
} {
  const library = byId("session-library", HTMLDialogElement);
  const open = byId("sessions", HTMLButtonElement);
  const preview = byId("session-preview");
  const scale = byId("session-scale");
  const reference = byId("session-power", HTMLInputElement);
  const apply = byId("session-ftp", HTMLButtonElement);
  const details = byId("session-breakdown", HTMLDetailsElement);
  let current: SessionId | undefined;
  let saved: number | undefined;
  let last = "";
  let editing = false;
  function select(id: SessionId): void {
    if (open.disabled) return;
    library.close();
    details.open = id === "ftp-test";
    last = "";
    // A saved FTP may lower the example, never silently raise it.
    choose(createSession(id, Math.min(100, saved ?? 100)));
    byId("session-title").focus({ preventScroll: true });
  }
  open.onclick = () => {
    library.showModal();
    library.scrollTop = 0;
  };
  byId("plan-week").onclick = () => {
    library.close();
    const panel = byId("week-panel", HTMLDetailsElement);
    panel.open = true;
    panel.querySelector("summary")?.focus();
    panel.scrollIntoView({ block: "start" });
  };
  for (const session of SESSIONS) byId("session-list").append(sessionCard(session, select));

  reference.oninput = () => {
    if (!current || open.disabled) return;
    editing = true;
    if (reference.checkValidity()) choose(createSession(current, reference.valueAsNumber), false);
    else refresh();
    editing = false;
  };
  apply.onclick = () => {
    if (saved === undefined) return;
    reference.value = String(saved);
    reference.dispatchEvent(new Event("input"));
  };
  function valid(): boolean {
    return Boolean(preview.hidden || scale.hidden || reference.validity.valid);
  }
  function renderErgScale(
    session: Session,
    workout: Workout,
    range: ValueRange | undefined,
    ftp: number | undefined,
  ): void {
    const watts = workout.referenceWatts ?? 100;
    if (!editing) reference.value = String(watts);
    apply.hidden = !ftp || ftp === watts;
    if (ftp) apply.textContent = `Use ${ftp} W FTP`;
    const peak = Math.max(...workout.steps.map((s) => trainerWatts(s.watts, range)));
    const clipped = session.blocks.some(([, pct]) => Math.round((watts * pct) / 100) > peak);
    const basis =
      watts === ftp
        ? "Using your FTP"
        : watts === 100
          ? "Example only. Enter your FTP or adjust by feel"
          : "Session reference only";
    text(
      "session-hint",
      valid()
        ? `${basis} · ${peak} W peak${clipped ? " (limited)" : ""}`
        : "Enter 25–600 W to update the preview.",
    );
  }
  function update(
    workout: Workout,
    ready: boolean,
    erg: boolean,
    range: ValueRange | undefined,
    ftp: number | undefined,
  ): void {
    open.disabled = !ready;
    const id = ready ? workout.sessionId : undefined;
    preview.hidden = !id;
    current = id;
    saved = ftp;
    if (!id) {
      last = "";
      return;
    }
    const key = JSON.stringify([workout, erg, range, ftp]);
    if (key === last && !editing) return;
    last = key;
    const session = sessionById(id);
    const test = id === "ftp-test";
    scale.hidden = test || !erg;
    byId("test-guide").hidden = !test;
    text("session-level", `${session.level.toUpperCase()} / ${session.minutes} MIN`);
    text("session-title", session.name);
    text("session-cue", session.cue);
    text("session-set", erg ? session.set + " · Intervals" : `View ${workout.steps.length} stages`);
    if (!scale.hidden) renderErgScale(session, workout, range, ftp);
    breakdown(workout, erg, range);
  }
  return { select, update, valid };
}
