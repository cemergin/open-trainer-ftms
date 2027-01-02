// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { savedFtp, saveFtp } from "../src/services";
import { mountRiderSettings } from "../src/ui/rider-settings";
import { byId } from "../src/ui/dom";
import { createWorkout } from "../src/workout";
import { spiceWorkout } from "../src/workout-spice";
import { ftpReference, powerPreview } from "../src/workout-preview";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});
function setup(): { settings: ReturnType<typeof mountRiderSettings>; watts: HTMLInputElement } {
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  const watts = byId("base-power", HTMLInputElement);
  const settings = mountRiderSettings(watts, () =>
    settings.preview(createWorkout("endurance", 60, 100), "endurance"),
  );
  return { settings, watts };
}
it("saves one optional FTP without silently raising trainer power", () => {
  const { settings, watts } = setup();
  const ftp = byId("rider-ftp", HTMLInputElement);
  expect(saveFtp(700)).toBe(false);
  ftp.value = "203";
  byId("save-ftp").click();
  expect(savedFtp()).toBe(203);
  expect(watts.value).toBe("");
  expect(byId("ftp-proposal").textContent).toContain("130 W reference (64% of 203 W FTP)");
  expect(byId("ftp-proposal").textContent).toContain("Z2 50:00");
  expect(byId("planned-zones").textContent).toContain("Z1 60:00");
  byId("use-ftp").click();
  expect(watts.value).toBe("130");
  byId("workout-options").dispatchEvent(new Event("input"));
  expect(watts.value).toBe("");
  watts.value = "85";
  watts.dispatchEvent(new Event("input"));
  byId("workout-options").dispatchEvent(new Event("input"));
  expect(watts.value).toBe("85");
  ftp.value = "";
  byId("save-ftp").click();
  expect(savedFtp()).toBeUndefined();
  settings.update(undefined, false);
  expect(byId("use-ftp", HTMLButtonElement).disabled).toBe(true);
});
it("shows a reminder only with a fresh reading and clears the 125% prompt on a reduction", () => {
  const { settings } = setup();
  const ride = {
    intensity: 120,
    status: "riding" as const,
    simulator: true,
    ergGuidance: "",
    target: 86,
    plannedTarget: 131,
    controlMode: "erg" as const,
    telemetry: { heartRateBpm: 140 },
  };
  const alert = byId("pulse-alert");
  settings.update(ride, true);
  expect(alert.hidden).toBe(true);
  expect(byId("erg-guidance").textContent).toBe("Trainer set to 86 W");
  ride.target = 131;
  settings.update(ride, true);
  expect(byId("erg-guidance").hidden).toBe(true);
  byId("pulse-limit", HTMLInputElement).value = "140";
  settings.update(ride, true);
  expect(alert.hidden).toBe(false);
  expect(settings.confirmIncrease(ride)).toBe(false);
  expect(settings.confirmIncrease(ride)).toBe(true);
  expect(settings.confirmIncrease(ride)).toBe(false);
  ride.intensity = 115;
  settings.update(ride, true);
  expect(settings.confirmIncrease(ride)).toBe(true);
  expect(byId("effort-confirm").textContent).toBe("");
  settings.update(undefined, false);
  expect(alert.hidden).toBe(true);
});
it("does not claim to save when local storage is unavailable", () => {
  vi.stubGlobal("localStorage", undefined);
  expect(savedFtp()).toBeUndefined();
  expect(saveFtp(125)).toBe(false);
});

it("previews the chosen mix and connected trainer's grid before a separate Apply action", () => {
  saveFtp(250);
  const { settings, watts } = setup();
  const original = spiceWorkout(createWorkout("intervals", 60, 100), "intervals", 1, "hot");
  const use = byId("use-ftp", HTMLButtonElement);
  settings.preview(original, "intervals", { minimum: 0, maximum: 210, increment: 10 });
  expect(byId("effort-preview").textContent).toMatch(
    /25:00 hard · 0[56]:\d\d longest · 130 W peak/,
  );
  expect(byId("ftp-proposal").textContent).toContain(
    "Five efforts · Hot mix 1 · 200 W reference (80% of 250 W FTP) · 210 W peak",
  );
  expect(byId("ftp-proposal").textContent).toContain("Z3 25:00");
  expect(byId("planned-zones").textContent).toContain("Z1 60:00");
  expect(watts.value).toBe("");
  byId("rider-ftp", HTMLInputElement).value = "200";
  settings.preview(original, "intervals");
  expect(use.disabled).toBe(true);
  use.click();
  expect(watts.value).toBe("");
  settings.preview(undefined, "intervals");
  expect(byId("effort-preview").hidden).toBe(true);
  expect(byId("planned-zones").hidden).toBe(true);
});
it("keeps the 60-minute main set and bounds every Five efforts recovery", () => {
  const mix = spiceWorkout(createWorkout("intervals", 60, 100), "intervals", 1, "hot");
  const { hard, longest, peak, zones } = powerPreview(mix, 100);
  expect(hard).toBe(1500);
  expect(longest).toBeGreaterThanOrEqual(300);
  expect(longest).toBeLessThanOrEqual(375);
  expect(peak).toBe(125);
  expect(zones.reduce((total, seconds) => total + seconds)).toBe(3600);
  expect(zones[5]).toBe(300);
});
it("keeps manual FTP-as-reference available and offers explicit goal-specific alternatives", () => {
  const steady = createWorkout("endurance", 60, 250);
  expect(powerPreview(steady, 250).zones[3]).toBe(3000);
  expect(ftpReference("endurance", 250)).toBe(160);
  expect(ftpReference("tempo", 250)).toBe(185);
  expect(ftpReference("endurance", 25)).toBeUndefined();
  const tempo = createWorkout("tempo", 60, 185);
  expect(powerPreview(tempo, 250).zones[2]).toBe(1000);
});
it("accounts for ramp targets when previewing imports and ignores infinite durations", () => {
  const ramp = {
    name: "Ramp",
    seconds: 60,
    steps: [{ name: "Climb", watts: 50, endWatts: 110, seconds: 60, effort: "hard" as const }],
  };
  expect(powerPreview(ramp, 100).zones).toEqual([5, 20, 15, 15, 5, 0, 0]);
  expect(powerPreview(createWorkout("free", 60, 100), 100).zones).toEqual(Array(7).fill(0));
});

it("never suggests a new reference for open rides, short demos or exact custom replays", () => {
  saveFtp(250);
  const { settings, watts } = setup();
  const demo = {
    name: "Demo",
    seconds: 30,
    steps: [{ name: "Spin", seconds: 30, watts: 80, effort: "steady" as const }],
  };
  const use = byId("use-ftp", HTMLButtonElement);
  settings.preview(demo, "endurance");
  expect(use.hidden).toBe(true);
  expect(byId("planned-zones").textContent).toContain("Z1 00:30");
  settings.preview(createWorkout("free", 30, 100), "free");
  expect(use.hidden).toBe(true);
  expect(byId("planned-zones").hidden).toBe(true);
  watts.disabled = true;
  settings.preview(createWorkout("hills", 20, 100), "hills");
  expect(use.disabled).toBe(true);
  expect(byId("effort-preview").textContent).toContain("05:00 hard");
});
