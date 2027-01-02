import { pocketTolerance } from "../effort";
import { byId } from "./dom";

export type PowerBand = "waiting" | "below" | "pocket" | "above";
export interface PowerFeedback {
  band: PowerBand;
  label: string;
  guidance: string;
  // ERG can mute coaching while a fresh measurement still has a position.
  position: number | null;
}

export function powerFeedback(
  power: number | undefined,
  target: number,
  riding: boolean,
  settling = false,
): PowerFeedback {
  if (
    !riding ||
    power === undefined ||
    !Number.isFinite(power) ||
    !Number.isFinite(target) ||
    target <= 0
  ) {
    return {
      band: "waiting",
      label: riding ? "Waiting for power" : "Ready for your rhythm",
      guidance: riding
        ? "Fresh trainer data will appear here."
        : "Ride to see how your power matches the target.",
      position: null,
    };
  }
  const delta = power - target;
  const tolerance = pocketTolerance(target);
  const position = Math.max(0, Math.min(100, 50 + (delta / tolerance) * 5));
  if (Math.abs(delta) <= tolerance)
    return {
      band: "pocket",
      label: "In the pocket",
      guidance: "Right on target. Keep that smooth rhythm.",
      position,
    };
  if (settling)
    return {
      band: "waiting",
      label: "ERG settling",
      guidance: "Hold cadence while resistance adjusts.",
      position,
    };
  if (delta < 0)
    return {
      band: "below",
      label: "Below target",
      guidance: `${Math.round(-delta)} W below target · hold a steady cadence.`,
      position,
    };
  return {
    band: "above",
    label: "Above target",
    guidance: `${Math.round(delta)} W above target · let the trainer settle.`,
    position,
  };
}

export function renderFeedback(
  power: number | undefined,
  target: number,
  speed: number | undefined,
  riding: boolean,
  settling = false,
): void {
  const feedback = powerFeedback(power, target, riding, settling);
  const panel = byId("ride-feedback");
  const band = settling ? "waiting" : feedback.band;
  panel.dataset.band = band;
  document.body.dataset.pocket = band;
  const needle = byId("power-needle");
  needle.hidden = feedback.position === null;
  if (feedback.position !== null)
    needle.style.setProperty("--power-position", `${feedback.position}%`);
  byId("feedback-label").textContent = feedback.label;
  byId("feedback-guidance").textContent = feedback.guidance;
  byId("live-speed").textContent =
    speed === undefined || !Number.isFinite(speed) ? "—" : speed.toFixed(1);
  byId("pocket-range").textContent =
    target > 0
      ? `${Math.max(0, Math.ceil(target - pocketTolerance(target)))}–${Math.floor(target + pocketTolerance(target))} W`
      : "—";
  document.body.classList.toggle("in-pocket", band === "pocket");
}
