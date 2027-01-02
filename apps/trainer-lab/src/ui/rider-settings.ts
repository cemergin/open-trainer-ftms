import type { Ride } from "../ride";
import { savedFtp, saveFtp, type ValueRange } from "../services";
import { createWorkout, formatTime, type Workout, type WorkoutMode } from "../workout";
import { spiceWorkout } from "../workout-spice";
import { ftpReference, powerPreview } from "../workout-preview";
import { byId, text } from "./dom";

type Rider = Pick<
  Ride,
  "status" | "simulator" | "intensity" | "ergGuidance" | "target" | "plannedTarget" | "controlMode"
> & {
  telemetry: { heartRateBpm?: number } | null;
};
interface RiderSettings {
  readonly ftp: number | undefined;
  update(ride: Rider | undefined, connected: boolean): void;
  confirmIncrease(ride: Rider): boolean;
  preview(workout: Workout | undefined, mode: WorkoutMode, range?: ValueRange): void;
}

function zoneSummary(zones: number[]): string {
  return zones
    .flatMap((seconds, index) =>
      seconds > 0 ? [`Z${index + 1} ${formatTime(Math.round(seconds))}`] : [],
    )
    .join(" · ");
}

function proposal(
  workout: Workout,
  mode: WorkoutMode,
  ftp: number,
  reference: number,
  range?: ValueRange,
): string {
  const base = createWorkout(mode, (workout.seconds ?? 0) / 60, reference);
  const mix = workout.spice;
  const proposed = mix ? spiceWorkout(base, mode, mix.variation, mix.level) : base;
  const { peak, zones } = powerPreview(proposed, ftp, range);
  const percent = Math.round((100 * reference) / ftp);
  return `${proposed.name} · ${reference} W reference (${percent}% of ${ftp} W FTP) · ${peak} W peak · ${zoneSummary(zones)}`;
}

export function mountRiderSettings(base: HTMLInputElement, refresh: () => void): RiderSettings {
  const ftp = byId("rider-ftp", HTMLInputElement);
  const pulse = byId("pulse-limit", HTMLInputElement);
  const use = byId("use-ftp", HTMLButtonElement);
  let stored = savedFtp();
  let suggestion: number | undefined;
  let applied = false;
  let lastPreview = "";
  // A suggestion belongs to the selected preset. Manual edits carry across presets.
  base.addEventListener("input", () => {
    applied = false;
  });
  byId("workout-options").addEventListener("input", () => {
    if (applied) base.value = "";
    applied = false;
  });
  ftp.oninput = () => {
    text("ftp-note", "Save to update your FTP.");
    refresh();
  };
  let armedUntil = 0;
  let armedRide: Rider | undefined;
  ftp.value = stored?.toString() ?? "";
  byId("save-ftp").onclick = () => {
    if (!ftp.reportValidity()) return;
    const value = ftp.value ? ftp.valueAsNumber : undefined;
    if (!saveFtp(value)) {
      text("ftp-note", "Could not update this device. Check browser storage.");
      return;
    }
    stored = value;
    text("ftp-note", value ? "FTP saved. Reference power unchanged." : "Saved FTP removed.");
    refresh();
  };
  use.onclick = () => {
    if (suggestion === undefined || base.disabled) return;
    base.value = String(suggestion);
    base.dispatchEvent(new Event("input", { bubbles: true }));
    applied = true;
    text("ftp-note", "Applied to this preset only. Review the profile before starting.");
    base.focus();
  };
  pulse.oninput = () => {
    pulse.reportValidity();
  };
  return {
    get ftp() {
      return stored;
    },
    preview(workout, mode, range) {
      const key = JSON.stringify([workout, mode, range, stored, base.disabled, ftp.value]);
      if (lastPreview === key) return;
      lastPreview = key;
      const timed = workout?.seconds ? workout : undefined;
      const plan = timed && powerPreview(timed, stored, range);
      byId("effort-preview").hidden = !plan?.hard;
      text(
        "effort-preview",
        plan?.hard
          ? `${formatTime(plan.hard)} hard · ${formatTime(plan.longest)} longest · ${plan.peak} W peak`
          : "",
      );
      byId("planned-zones").hidden = !plan || !stored;
      text(
        "planned-zones",
        plan && stored ? `Plan at ${stored} W FTP · ${zoneSummary(plan.zones)}` : "",
      );

      suggestion =
        timed &&
        timed.seconds !== null &&
        timed.seconds >= 600 &&
        timed.seconds <= 7200 &&
        !base.disabled &&
        stored &&
        stored === ftp.valueAsNumber
          ? ftpReference(mode, stored)
          : undefined;
      use.disabled = use.hidden = suggestion === undefined;
      byId("ftp-proposal").hidden = use.hidden;
      if (suggestion && stored && timed) {
        text("ftp-proposal", proposal(timed, mode, stored, suggestion, range));
        text("use-ftp", `Apply ${suggestion} W reference`);
      }
    },
    confirmIncrease(ride) {
      if (ride.intensity !== 120) return true;
      if (armedRide === ride && performance.now() < armedUntil) {
        armedRide = undefined;
        text("effort-confirm", "");
        return true;
      }
      armedRide = ride;
      armedUntil = performance.now() + 5000;
      text("effort-confirm", "Above 120% · press + again to confirm 125%.");
      return false;
    },
    update(ride, connected) {
      byId("bike-safety").hidden = !connected || !!ride?.simulator || ride?.status !== "ready";
      if (
        armedRide &&
        (ride !== armedRide || ride.intensity !== 120 || performance.now() >= armedUntil)
      ) {
        armedRide = undefined;
        text("effort-confirm", "");
      }
      const limit = pulse.valueAsNumber;
      const bpm = ride?.status === "riding" ? ride.telemetry?.heartRateBpm : undefined;
      const high = pulse.validity.valid && bpm !== undefined && bpm >= limit;
      byId("pulse-alert").hidden = !high;
      text(
        "pulse-alert",
        high
          ? "Heart rate reminder · at or above " + String(limit) + " bpm. Check your effort."
          : "",
      );
      const acknowledged =
        ride?.status === "riding" &&
        ride.controlMode === "erg" &&
        ride.target !== ride.plannedTarget
          ? `Trainer set to ${ride.target} W`
          : "";
      const cue = [acknowledged, ride?.ergGuidance].filter(Boolean).join(" · ");
      byId("erg-guidance").hidden = !cue;
      text("erg-guidance", cue);
    },
  };
}
