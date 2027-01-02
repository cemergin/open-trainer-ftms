import type { WorkoutStep } from "../workout";

export function profileBar(
  step: WorkoutStep,
  start: number,
  end: number,
  max: number,
  erg: boolean,
): HTMLElement {
  const bar = document.createElement("span");
  bar.className = `profile-block ${step.effort}`;
  bar.style.flex = String(Number.isFinite(step.seconds) ? step.seconds : 1);
  const peak = Math.max(start, end);
  bar.style.height = `${erg ? Math.max(12, (peak / max) * 100) : { easy: 38, steady: 64, hard: 95 }[step.effort]}%`;
  if (erg && start !== end)
    bar.style.clipPath = `polygon(0 ${100 - (100 * start) / peak}%, 100% ${100 - (100 * end) / peak}%, 100% 100%, 0 100%)`;
  return bar;
}
