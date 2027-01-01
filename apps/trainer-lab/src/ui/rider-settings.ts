import type { Ride } from "../ride";
import { savedFtp, saveFtp } from "../services";
import { byId, text } from "./dom";

type Rider = Pick<
  Ride,
  "status" | "simulator" | "intensity" | "ergGuidance" | "target" | "plannedTarget" | "controlMode"
> & {
  telemetry: { heartRateBpm?: number } | null;
};
interface RiderSettings {
  update(ride: Rider | undefined, connected: boolean): void;
  confirmIncrease(ride: Rider): boolean;
}

export function mountRiderSettings(base: HTMLInputElement): RiderSettings {
  const ftp = byId("rider-ftp", HTMLInputElement);
  const pulse = byId("pulse-limit", HTMLInputElement);
  const use = byId("use-ftp", HTMLButtonElement);
  let stored = savedFtp();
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
    text("ftp-note", value ? "Saved for future analyses." : "Saved FTP removed.");
    use.disabled = !stored || base.disabled;
  };
  use.onclick = () => {
    if (!stored || base.disabled) return;
    base.value = String(Math.floor(stored / 5) * 5);
    base.dispatchEvent(new Event("input", { bubbles: true }));
    text("ftp-note", "Base set to " + base.value + " W, rounded down to a 5 W step.");
    base.focus();
  };
  pulse.oninput = () => {
    pulse.reportValidity();
  };
  return {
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
      use.disabled = !stored || base.disabled;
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
