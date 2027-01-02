// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { byId } from "../src/ui/dom";
import { mountPlanPage } from "../src/ui/plan-page";
import { mountWeek } from "../src/ui/week";
import { loadWeek, saveWeek } from "../src/services";
import { newWeek, sessionDay } from "../src/training-week";

it("restores the ride page on return and keeps planning unavailable while riding", () => {
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  vi.stubGlobal("scrollTo", vi.fn());
  const week = vi.fn();
  let ready = true;
  const { close } = mountPlanPage(() => ready, week, vi.fn());
  byId("open-week").click();
  expect(week).toHaveBeenCalledOnce();
  expect(byId("ride-page").hidden).toBe(true);
  expect(document.activeElement).toBe(byId("week-title"));
  byId("back-to-ride").click();
  expect(byId("ride-page").hidden).toBe(false);
  expect(document.activeElement).toBe(byId("step-name"));
  byId("new-ride").hidden = false;
  byId("return-week").click();
  byId("back-to-ride").click();
  expect(document.activeElement).toBe(byId("summary-title"));
  ready = false;
  byId("open-week").click();
  history.replaceState(null, "", "#plan");
  window.dispatchEvent(new Event("hashchange"));
  expect(location.hash).toBe("");
  expect(byId("week-panel").hidden).toBe(true);
  close();
  vi.unstubAllGlobals();
});

it("loads only the requested week and can switch dates while planning is open", () => {
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  vi.stubGlobal("scrollTo", vi.fn());
  const week = vi.fn();
  const ride = vi.fn();
  const { enter, close } = mountPlanPage(() => true, week, ride);
  const addition = sessionDay("fri", "social");
  enter("2026-03-02", addition);
  expect(week).toHaveBeenCalledExactlyOnceWith("2026-03-02", addition);
  expect(location.hash).toBe("#plan");
  expect(document.activeElement).toBe(byId("week-title"));
  byId("week-next").focus();
  enter("2026-03-09");
  expect(week).toHaveBeenCalledTimes(2);
  expect(week).toHaveBeenLastCalledWith("2026-03-09", undefined);
  expect(document.activeElement).toBe(byId("week-title"));
  expect(ride).toHaveBeenCalledOnce();
  close();
  vi.unstubAllGlobals();
});

it("keeps an edited week separate from another tab's changes until discard", () => {
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  byId("week-panel").scrollIntoView = vi.fn();
  mountWeek(vi.fn());
  const change = (): void => {
    window.dispatchEvent(new StorageEvent("storage", { key: "open-trainer:week:v1" }));
  };
  saveWeek(newWeek("easy", ["mon"]));
  change();
  expect(byId("week-label").textContent).toBe("Take it easy");
  byId("week-edit").click();
  saveWeek(newWeek("bursts", ["sat"]));
  change();
  expect(byId("week-status").textContent).toContain("another tab");
  byId("week-next").click();
  expect(byId("week-editor").hidden).toBe(false);
  byId("week-current").click();
  expect(byId("week-label").textContent).toBe("Draft week");
  byId("week-cancel").click();
  expect(byId("week-label").textContent).toBe("Practice bursts");
  byId("week-repeat").click();
  byId("week-next").click();
  expect(byId("week-label").textContent).toBe("Practice bursts");
  byId("week-repeat").click();
  byId("week-next").click();
  expect(byId("week-label").textContent).toBe("Example week");
  byId("week-prev").click();
  expect(loadWeek()?.goal).toBe("bursts");
});
