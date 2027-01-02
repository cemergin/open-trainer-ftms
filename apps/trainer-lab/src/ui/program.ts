import { adjustment, minutesIn, programWeeks } from "../program";
import { hasDatedWeek, trainerLog, loadWeek, saveProgram } from "../services";
import { days, weeklyGoals, type TrainingWeek } from "../training-week";
import { thisMonday, shortDate, shiftDate, rideName } from "../week-calendar";
import { byId, text } from "./dom";
import "./program.css";

export function mountProgram(
  start: () => string,
  hasDraft: (date: string) => boolean,
  show: (date: string, draft?: TrainingWeek) => void,
) {
  const panel = byId("program", HTMLDialogElement);
  const goal = byId("program-goal", HTMLSelectElement);
  const first = byId("program-start", HTMLSelectElement);
  const save = byId("program-save", HTMLButtonElement);
  for (const [id, item] of Object.entries(weeklyGoals)) goal.add(new Option(item.name, id));
  const controls = days.map((day) => {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = ["tue", "thu", "sat"].includes(day);
    label.append(input, day.toUpperCase());
    byId("program-days").append(label);
    return { input, day };
  });
  let available: ReturnType<typeof programWeeks> = [];
  function preview(): void {
    save.disabled = true;
    available = [];
    const chosen = controls.filter((c) => c.input.checked).map((c) => c.day);
    const rows = byId("program-weeks");
    rows.replaceChildren();
    if (chosen.length < 2 || chosen.length > 4) {
      text("program-notice", "Choose two to four days to see the schedule.");
      return;
    }
    try {
      const weeks = programWeeks(first.value, goal.value as TrainingWeek["goal"], chosen);
      const longest = Math.max(...weeks.map(({ week }) => minutesIn(week)));
      for (const row of weeks) {
        const { week, monday, phase } = row;
        const keep = hasDraft(monday) || hasDatedWeek(monday);
        const card = document.createElement("div");
        card.className = "program-row";
        const summary = document.createElement("strong");
        summary.textContent = shortDate(monday) + " · " + phase;
        const effort = document.createElement("span");
        effort.textContent = keep ? "Keep existing" : String(minutesIn(week)) + " min";
        const steps = document.createElement("small");
        steps.textContent = keep
          ? "This week stays as you planned it."
          : week.days
              .flatMap((d) =>
                d.type === "ride"
                  ? [d.day.toUpperCase() + " " + rideName(d) + " " + String(d.minutes) + "′"]
                  : [],
              )
              .join("  ·  ");
        card.append(summary, effort, steps);
        if (!keep) {
          const bar = document.createElement("i");
          bar.setAttribute("aria-hidden", "true");
          bar.style.width = String((minutesIn(week) / longest) * 100) + "%";
          card.append(bar);
        }
        rows.append(card);
        if (!keep) available.push(row);
      }
      save.disabled = !available.length;
      text(
        "program-notice",
        available.length
          ? "After riding, rate your effort to get suggestions for next week."
          : "These weeks are already planned. Choose a later Monday.",
      );
      save.textContent =
        "Schedule " + String(available.length) + (available.length === 1 ? " week" : " weeks");
    } catch {
      text("program-notice", "Cannot read this calendar. Check browser storage before saving.");
    }
  }
  byId("open-program").onclick = () => {
    const current = thisMonday();
    const date = start();
    const selected = date > current ? date : shiftDate(current, 7);
    first.replaceChildren();
    for (const monday of new Set([
      ...Array.from({ length: 13 }, (_, i) => shiftDate(current, i * 7)),
      selected,
    ])) {
      first.add(new Option(shortDate(monday) + ", " + monday.slice(0, 4), monday));
    }
    first.value = selected;
    preview();
    panel.showModal();
  };
  panel.onchange = preview;
  save.onclick = () => {
    const entry = available[0];
    if (!entry || save.disabled) return;
    try {
      saveProgram(available);
    } catch {
      save.disabled = true;
      text(
        "program-notice",
        "Calendar changed or unavailable. Reopen the program to review it. No weeks were added.",
      );
      return;
    }
    panel.close();
    show(entry.monday);
    text(
      "week-status",
      String(available.length) +
        " new " +
        (available.length === 1 ? "week" : "weeks") +
        " scheduled. Use the arrows to review each week.",
    );
  };
  return (week: TrainingWeek | undefined, monday: string): void => {
    const panel = byId("adapt-week");
    panel.hidden = true;
    const next = shiftDate(monday, 7);
    if (!week || monday !== thisMonday() || hasDraft(next)) return;
    try {
      const original = loadWeek(next);
      const offer = adjustment(week, monday, trainerLog(), original);
      if (!offer) return;
      const description = original
        ? String(minutesIn(original)) + " → " + String(minutesIn(offer.week))
        : String(minutesIn(offer.week));
      text(
        "adapt-copy",
        offer.reason + " " + shortDate(next) + " · " + description + " min. Review before saving.",
      );
      panel.hidden = false;
      byId("adapt-apply").onclick = () => show(next, offer.week);
    } catch {
      panel.hidden = true;
    }
  };
}
