// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { savedFtp, saveFtp } from "../src/services";
import { mountRiderSettings } from "../src/ui/rider-settings";
import { byId } from "../src/ui/dom";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});
function setup(): { settings: ReturnType<typeof mountRiderSettings>; watts: HTMLInputElement } {
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  const watts = byId("base-power", HTMLInputElement);
  const settings = mountRiderSettings(watts);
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
  byId("use-ftp").click();
  expect(watts.value).toBe("200");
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
