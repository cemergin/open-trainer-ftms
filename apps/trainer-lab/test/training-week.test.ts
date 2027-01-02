// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import {
  days,
  exampleWeek,
  newWeek,
  parseWeek,
  sessionDay,
  weekExamples,
} from "../src/training-week";
import { SESSIONS } from "../src/sessions";
import { loadWeek, saveWeek, readWeek } from "../src/services";
import { mountWeek } from "../src/ui/week";
import { byId } from "../src/ui/dom";

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
const sample = readFileSync("public/endurance-week.example.json", "utf8");
it("accepts and persists the public example without changing rest days or targets", async () => {
  const week = parseWeek(sample);
  saveWeek(week);
  expect(loadWeek()).toEqual(week);
  expect(week.days[3]).toMatchObject({ preset: "hills", minutes: 20, referenceWatts: "auto" });
  await expect(readWeek(new File(["x".repeat(32001)], "test"))).rejects.toThrow("32 KB");
  const upload = new File([sample], "test.json");
  Object.assign(upload, { text: () => Promise.resolve(sample) });
  await expect(readWeek(upload)).resolves.toEqual(week);
});

it.each([
  { minutes: 0 },
  { minutes: 400 },
  { minutes: "30" },
  { preset: "free" },
  { preset: "ftp-test", minutes: 60, variant: "classic" },
  { preset: "ftp-test", minutes: 75, variant: "hot" },
  { preset: "social", minutes: 20, variant: "classic" },
  { preset: "hills", minutes: 75 },
  { preset: "__proto__" },
  { variant: "wild" },
  { referenceWatts: 500 },
  { day: "tue" },
  { purpose: 42 },
])("rejects malformed days %j", (bad) => {
  const week = parseWeek(sample);
  Object.assign(week.days[3] ?? {}, bad);
  expect(() => parseWeek(JSON.stringify(week))).toThrow();
});
it("rejects unknown goals, duplicates and wrong versions", () => {
  const plan = parseWeek(sample);
  for (const change of [{ goal: "__proto__" }, { days: plan.days.slice(1) }, { version: 3 }]) {
    expect(() => parseWeek(JSON.stringify({ ...plan, ...change }))).toThrow();
  }
});
it("suggests only on chosen days and keeps rest days intact", () => {
  expect(newWeek("climbing", ["mon", "wed"]).days.slice(0, 3)).toMatchObject([
    { day: "mon", type: "ride", preset: "hills" },
    { day: "tue", type: "rest" },
    { day: "wed", type: "ride", preset: "endurance" },
  ]);
  expect(newWeek("easy", ["mon", "wed"]).days[2]).toMatchObject({ preset: "recovery" });
});

it("offers four editable weeks with rest days, purpose and no automatic FTP tests", () => {
  expect(weekExamples).toHaveLength(4);
  const totals = weekExamples.map((example) => {
    const plan = exampleWeek(example);
    expect(plan.days.map((d) => d.day)).toEqual(days);
    expect(parseWeek(JSON.stringify(plan))).toEqual(plan);
    const rides = plan.days.filter((d) => d.type === "ride");
    expect(rides.length).toBeLessThan(7);
    expect(rides.every((d) => d.purpose && d.preset !== "ftp-test")).toBe(true);
    const effort = rides.filter((d) => !["social", "base", "recovery-ride"].includes(d.preset));
    expect(effort.length).toBeLessThan(rides.length / 2);
    if (effort.length === 2) {
      const [first, last] = effort.map((d) => days.indexOf(d.day));
      expect((last ?? 0) - (first ?? 0)).toBeGreaterThan(1);
    }
    return rides.reduce((sum, d) => sum + d.minutes, 0);
  });
  expect(totals).toEqual([50, 150, 185, 40]);
});

it.each(SESSIONS)("round-trips $name at exactly its scheduled duration", ({ id, minutes }) => {
  const ride = sessionDay("wed", id);
  const week = newWeek("easy", [ride]);
  expect(parseWeek(JSON.stringify(week)).days[2]).toEqual({
    type: "ride",
    day: "wed",
    preset: id,
    minutes,
    variant: "classic",
    referenceWatts: "auto",
  });
});

it("adds no extra hard day when a fixed effort is already in the week", () => {
  const plan = newWeek("bursts", [
    sessionDay("tue", "over-unders"),
    "thu",
    sessionDay("sat", "two-two"),
  ]);
  expect(plan.days[3]).toMatchObject({ preset: "endurance" });
});
it("keeps a manually scheduled test without adding another effort", () => {
  const test = sessionDay("sun", "ftp-test");
  const plan = newWeek("bursts", ["mon", "thu", "sat", test]);
  expect(plan.days[0]).toMatchObject({ preset: "endurance" });
  expect(plan.days[3]).toMatchObject({ preset: "endurance" });
  expect(plan.days[5]).toMatchObject({ preset: "endurance" });
  expect(plan.days[6]).toEqual(test);
  expect(newWeek("climbing", ["sat", test]).days[5]).toMatchObject({ preset: "endurance" });
});

function change(label: string, value: string): void {
  const node = document.querySelector<HTMLSelectElement>(label);
  if (!node) throw new Error(label);
  node.value = value;
  node.dispatchEvent(new Event("change", { bubbles: true }));
}

it("loads examples only as drafts and loads saved sessions directly from Today", () => {
  vi.spyOn(Date.prototype, "getDay").mockReturnValue(2);
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  byId("week-panel").scrollIntoView = vi.fn();
  const loadRide = vi.fn();
  mountWeek(loadRide);
  const cards = document.querySelectorAll<HTMLButtonElement>(".week-examples button");
  expect(cards).toHaveLength(4);
  const club = cards[1];
  expect(club?.textContent).toContain("4 rides · 150 min");
  expect(club?.querySelectorAll(".week-strip b")).toHaveLength(7);
  expect(club?.getAttribute("aria-pressed")).toBe("false");
  club?.click();
  expect(byId("week-label").textContent).toBe("Draft week");
  expect(byId("week-today").textContent).toContain("Club week");
  expect(club?.getAttribute("aria-pressed")).toBe("true");
  expect(byId("week-days").querySelectorAll("time")).toHaveLength(7);
  expect(byId("week-days").querySelectorAll(".workout-profile")).toHaveLength(4);
  byId("week-draft").click();
  expect(byId("week-status").textContent).toContain("All rides are fixed");
  expect(loadRide).not.toHaveBeenCalled();
  expect(loadWeek()).toBeNull();
  byId("week-save").click();
  expect(byId("week-today").textContent).toBe("Today · 2 × 10 tempo · 40 min");
  byId("load-today").click();
  expect(loadRide).toHaveBeenCalledWith(
    expect.objectContaining({ preset: "tempo-blocks" }),
    expect.any(String),
  );
  byId("week-edit").click();
  change('[aria-label="tue workout"]', "ftp-test");
  expect(byId("plan-context").textContent).toContain("2 × 10 tempo");
  expect(byId("week-total").textContent).toContain("185 min");
  byId("load-today").click();
  expect(loadRide).toHaveBeenLastCalledWith(
    expect.objectContaining({ preset: "tempo-blocks" }),
    expect.any(String),
  );
  expect(loadWeek()?.days[1]).toMatchObject({ preset: "tempo-blocks" });
  club?.click();
  expect(byId("week-total").textContent).toContain("150 min");
  change('[aria-label="tue workout"]', "hills");
  change('[aria-label="wed workout"]', "ftp-test");
  change("#week-goal", "climbing");
  byId("week-draft").click();
  expect(byId("week-status").textContent).toContain("already has a demanding session");
  change('[aria-label="tue workout"]', "hills");
  byId("week-save").click();
  expect(loadWeek()?.days[1]).toMatchObject({ preset: "hills", minutes: 20 });
  expect(loadWeek()?.days[2]).toEqual(sessionDay("wed", "ftp-test"));
});

it("keeps flexible edits in a draft and sets up a saved ride only on request", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 2, 8, 12));
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  byId("week-panel").scrollIntoView = vi.fn();
  const loadRide = vi.fn();
  mountWeek(loadRide);
  expect(byId("week-label").textContent).toBe("Example week");
  expect(byId("week-today").textContent).not.toContain("Today");
  expect(byId("load-today").hidden).toBe(true);
  change('[aria-label="mon workout"]', "tempo");
  change('[aria-label="mon duration"]', "40");
  change('[aria-label="mon spice"]', "hot");
  expect(loadWeek()).toBeNull();
  expect(loadRide).not.toHaveBeenCalled();
  byId("week-save").click();
  expect(byId("week-strip").querySelector("[aria-current]")?.textContent).toContain("Rest");
  expect(byId("week-strip").querySelector("[aria-current] button")).toBeNull();
  byId("week-strip").querySelector("button")?.click();
  expect(loadRide).toHaveBeenCalledWith(
    expect.objectContaining({ preset: "tempo", minutes: 40, variant: "hot" }),
    expect.any(String),
  );
  byId("week-edit").click();
  change("#week-goal", "climbing");
  byId("week-draft").click();
  expect(loadWeek()?.days[0]).toMatchObject({ preset: "tempo" });
  byId("week-save").click();
  expect(loadWeek()?.days[0]).toMatchObject({ preset: "hills", minutes: 40, variant: "hot" });
  expect(byId("week-label").textContent).toBe("Climb stronger");
  byId("week-repeat").click();
  vi.setSystemTime(new Date(2026, 2, 9, 12));
  window.dispatchEvent(new Event("focus"));
  expect(byId("load-today").hidden).toBe(false);
  byId("load-today").click();
  expect(loadRide).toHaveBeenLastCalledWith(
    expect.objectContaining({ preset: "hills", minutes: 40, variant: "hot" }),
    expect.any(String),
  );
  vi.setSystemTime(new Date(2026, 2, 15, 12));
  byId("load-today").click();
  expect(loadRide).toHaveBeenCalledTimes(2);
  expect(byId("load-today").hidden).toBe(true);
  expect(byId("week-today").textContent).toBe("Today · Rest");
  byId("week-edit").click();
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("Full");
  });
  byId("week-save").click();
  expect(byId("week-status").textContent).toContain("Could not save");
});
