// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { adjustment, minutesIn, programWeeks } from "../src/program";
import { hasDatedWeek, saveProgram, loadWeek, saveWeek, repeatWeek } from "../src/services";
import { parseWeek, newWeek, sessionDay } from "../src/training-week";
import { slotKey } from "../src/week-calendar";
import type { RideRecord } from "../src/ride";
import { mountProgram } from "../src/ui/program";
import { byId } from "../src/ui/dom";

const monday = "2026-12-28";
const series = programWeeks(monday, "climbing", ["tue", "fri", "sat"]);
afterEach(() => {
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
it("gives each goal a valid four week block and a lighter fourth week", () => {
  expect(() => programWeeks(monday, "easy", ["mon", "mon"])).toThrow();
  for (const goal of ["bursts", "climbing", "easy", "aerobic-endurance"] as const) {
    const block = programWeeks(monday, goal, ["tue", "sat", "wed", "sun"]);
    expect(block.map((w) => w.monday)).toEqual([monday, "2027-01-04", "2027-01-11", "2027-01-18"]);
    for (const row of block) expect(parseWeek(JSON.stringify(row.week))).toEqual(row.week);
    expect(block.map((w) => minutesIn(w.week))).toEqual(
      goal === "easy" ? [60, 65, 65, 30] : [80, 90, 95, 30],
    );
  }
});
it("applies a block atomically, preserves repeats, and gives explicit edits priority", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 25));
  const easy = newWeek("easy", ["mon"]);
  repeatWeek(easy, monday);
  saveWeek(easy, "2027-01-11");
  expect(() => saveProgram(series)).toThrow();
  expect(hasDatedWeek(monday)).toBe(false);
  expect(loadWeek(monday)).toEqual(easy);
  saveProgram(series.filter((r) => !hasDatedWeek(r.monday)));
  expect(loadWeek(monday)).toEqual(series[0]?.week);
  expect(loadWeek("2027-01-11")).toEqual(easy);
  saveWeek(easy, monday);
  expect(loadWeek(monday)).toEqual(easy);
  expect(loadWeek("2027-01-25")).toEqual(easy);
});
const week = newWeek("aerobic-endurance", ["tue", "sat"]);
const finished = week.days
  .filter((d) => d.type === "ride")
  .map(
    (day) =>
      ({
        completed: true,
        simulator: false,
        plannedSlot: slotKey(monday, day),
        effortRating: 5,
        seconds: 1200,
        workoutElapsed: 1200,
      }) as RideRecord,
  );
it("adjusts a draft from rated trainer rides without prescribing watts", () => {
  expect(adjustment(week, monday, [], week)).toBeNull();
  expect(
    adjustment(
      week,
      monday,
      finished.map((r) => ({ ...r, simulator: true })),
      week,
    ),
  ).toBeNull();
  expect(adjustment(week, monday, finished, week)?.week.days[1]).toMatchObject({ minutes: 30 });
  expect(minutesIn(week)).toBe(40);
  expect(adjustment(week, monday, finished, newWeek("easy", ["tue"]))).toBeNull();
  expect(adjustment(week, monday, finished, newWeek("easy", []))).toBeNull();
  const more = series[1]?.week ?? week;
  expect(adjustment(week, monday, finished.slice(0, 1), more)?.week.days[5]).toMatchObject({
    minutes: 20,
  });
  expect(adjustment(week, monday, finished, more)).toBeNull();
  expect(
    adjustment(
      week,
      monday,
      finished,
      newWeek("bursts", [sessionDay("sat", "two-two"), sessionDay("tue", "social")]),
    ),
  ).toBeNull();
  for (const change of [{ effortRating: 9 }, { workoutElapsed: 1600 }]) {
    const next = adjustment(
      week,
      monday,
      finished.map((r) => ({ ...r, ...change })),
      null,
    );
    expect(next?.week.days[1]).toMatchObject({ minutes: 15, preset: "recovery" });
  }
});
it("keeps rest weeks and fixed sessions intact even when the previous week felt hard", () => {
  const hard = finished.map((r) => ({ ...r, effortRating: 9 }));
  const fixed = sessionDay("sat", "two-two");
  const next = newWeek("bursts", [fixed, "tue"]);
  expect(adjustment(week, monday, hard, next)?.week.days[5]).toEqual(fixed);
  expect(adjustment(week, monday, hard, newWeek("easy", []))).toBeNull();
  expect(adjustment(week, monday, hard, newWeek("easy", [fixed]))).toBeNull();
});
it("previews the dated program, keeps drafts and fails closed on another tab editing", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 24));
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  const panel = byId("program", HTMLDialogElement);
  panel.showModal = vi.fn();
  panel.close = vi.fn();
  const show = vi.fn();
  mountProgram(
    () => monday,
    (d) => d === "2027-01-11",
    show,
  );
  byId("open-program").click();
  expect(byId("program-save").textContent).toBe("Schedule 3 weeks");
  const boxes = byId("program-days").querySelectorAll("input");
  boxes[1]?.click();
  boxes[3]?.click();
  expect(byId("program-save", HTMLButtonElement).disabled).toBe(true);
  boxes[1]?.click();
  saveWeek(week, monday);
  byId("program-save").click();
  expect(show).not.toHaveBeenCalled();
  byId("open-program").click();
  byId("program-save").click();
  expect(show).toHaveBeenCalledWith("2027-01-04");
  expect(loadWeek("2027-01-11")).toBeNull();
});
