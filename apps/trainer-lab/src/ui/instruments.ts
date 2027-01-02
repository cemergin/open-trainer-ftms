import type { TrainerTelemetry } from "../services";
import type { RideStatus } from "../ride";
import type { RideControlMode } from "../ride-control";
import { INTENSITY_STEP, MAX_INTENSITY, MIN_INTENSITY } from "../workout-intensity";
import { formatTime } from "../workout";
import { byId, text } from "./dom";
import { renderFeedback } from "./feedback";

interface Controls {
  controlMode: RideControlMode;
  controlTarget: number | undefined;
  intensity: number;
  resistanceIncrement: number | undefined;
}

interface Instruments extends Controls {
  telemetry: TrainerTelemetry | null | undefined;
  status: RideStatus;
  target: number;
  elapsed: number;
  remaining: number;
  duration: number | null;
  distanceKm: number;
  referenceWatts: number | undefined;
  autoPause: number | null;
  settling: boolean;
  connected: boolean;
  simulator: boolean;
  source: string;
  busy: boolean;
}

export function controlDisplay(state: Controls): {
  label: string;
  value: number;
  unit: string;
  change: string;
  step: string;
} {
  if (state.controlMode === "erg")
    return {
      label: "INTENSITY",
      value: state.intensity,
      unit: "%",
      change: `workout intensity by ${INTENSITY_STEP} percentage points`,
      step: `${INTENSITY_STEP}%`,
    };
  if (state.controlMode === "terrain")
    return {
      label: "ROAD GRADE",
      value: state.controlTarget ?? 0,
      unit: "%",
      change: "road grade by 0.5 percentage points",
      step: "0.5%",
    };
  const increment = Math.max(1, state.resistanceIncrement ?? 1);
  return {
    label: "RESISTANCE",
    value: state.controlTarget ?? 5,
    unit: "level",
    change: `resistance by ${increment}`,
    step: String(increment),
  };
}

// Both views consume one read-only snapshot. Commands remain in the ride controller.
export function renderInstruments(state: Instruments): void {
  renderReadings(state);
  renderTarget(state);
  renderGuidance(state);
  renderClock(state);
}

function renderReadings({ telemetry, connected, simulator, source }: Instruments): void {
  text(
    "power",
    telemetry?.instantaneousPowerWatts === undefined
      ? "—"
      : String(Math.round(telemetry.instantaneousPowerWatts)),
  );
  text(
    "cadence",
    telemetry?.instantaneousCadenceRpm === undefined
      ? "—"
      : String(Math.round(telemetry.instantaneousCadenceRpm)),
  );
  text(
    "power-caption",
    !connected
      ? "Trainer offline"
      : simulator
        ? "Simulated power · demo mode"
        : !telemetry
          ? "Waiting for fresh trainer data…"
          : source === "external"
            ? "Power from your selected external sensor"
            : source === "none"
              ? "Power source is off"
              : "Live from your trainer",
  );
}

function renderTarget(state: Instruments): void {
  const { status, controlMode, intensity, target, referenceWatts } = state;
  const { value, unit: targetUnit, label, change, step } = controlDisplay(state);
  text("control-label", label);
  text("control-unit", targetUnit);
  text("target", String(value));
  byId("target-detail").hidden = byId("intensity-help").hidden = controlMode !== "erg";
  text("target-detail", `Target ${target} W`);
  text(
    "intensity-help",
    referenceWatts
      ? `Reference ${referenceWatts} W · scales the whole workout`
      : "Scales every target in your workout.",
  );

  const locked = !["riding", "paused"].includes(status) || state.busy;
  const down = byId("power-down", HTMLButtonElement);
  const up = byId("power-up", HTMLButtonElement);
  down.disabled = locked || (controlMode === "erg" && intensity <= MIN_INTENSITY);
  up.disabled = locked || (controlMode === "erg" && intensity >= MAX_INTENSITY);
  down.setAttribute("aria-label", `Decrease ${change}`);
  up.setAttribute("aria-label", `Increase ${change}`);
  text("adjust-step", step);
}

function renderGuidance({
  telemetry,
  status,
  target,
  controlMode,
  settling,
  autoPause,
}: Instruments): void {
  byId("auto-pause").hidden = autoPause === null;
  text("auto-pause-countdown", autoPause === 0 ? "Pausing…" : `${autoPause ?? 10}s`);
  renderFeedback(
    telemetry?.instantaneousPowerWatts,
    controlMode === "erg" ? target : 0,
    telemetry?.instantaneousSpeedKph,
    status === "riding",
    settling,
  );
  if (status === "paused") {
    text("feedback-label", "Ride paused");
    text("feedback-guidance", "Changes apply when you resume.");
  } else if (controlMode === "erg" && target === 0 && status === "riding") {
    text("feedback-label", "Zero-watt interval");
    text("feedback-guidance", "No power target to chase.");
  } else if (controlMode !== "erg") {
    text("feedback-label", controlMode === "terrain" ? "Follow the road" : "Find your effort");
    text(
      "feedback-guidance",
      controlMode === "terrain"
        ? "Shift gears with the grade. Power follows your effort."
        : "Adjust resistance, gears, and cadence to set your effort.",
    );
  }
  byId("ride-feedback").classList.toggle("no-power-target", controlMode !== "erg" || target === 0);
}

function renderClock({ elapsed, duration, remaining, distanceKm }: Instruments): void {
  text("elapsed", formatTime(Math.floor(elapsed)));
  text("total-time", duration === null ? "elapsed" : `/ ${formatTime(Math.round(duration))}`);
  text("remaining", duration === null ? `${distanceKm.toFixed(2)} km` : formatTime(remaining));
  text("remaining-label", duration === null ? "DISTANCE" : "INTERVAL LEFT");
}
