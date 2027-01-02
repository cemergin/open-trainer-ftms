// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { newWeek, parseWeek } from "../src/training-week";
import { loadWeek, saveWeek, readWeek } from "../src/services";
import { mountWeek } from "../src/ui/week";
import { byId } from "../src/ui/dom";

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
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

it("edits a draft independently from the saved plan and previews it only on request", () => {
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  const preview = vi.fn();
  mountWeek(preview);
  expect(byId("week-label").textContent).toBe("Example week");
  expect(byId("week-today").textContent).not.toContain("Today");
  expect(byId("week-preview").hidden).toBe(true);
  function change(label: string, value: string): void {
    const node = document.querySelector<HTMLSelectElement>(label);
    if (!node) throw new Error(label);
    node.value = value;
    node.dispatchEvent(new Event("change", { bubbles: true }));
  }
  change('[aria-label="mon workout"]', "tempo");
  change('[aria-label="mon duration"]', "40");
  change('[aria-label="mon spice"]', "hot");
  expect(loadWeek()).toBeNull();
  expect(preview).not.toHaveBeenCalled();
  document.querySelector<HTMLButtonElement>('[aria-label="Preview mon"]')?.click();
  expect(preview).toHaveBeenCalledWith(
    expect.objectContaining({ preset: "tempo", minutes: 40, variant: "hot" }),
  );
  byId("week-save").click();
  change("#week-goal", "climbing");
  byId("week-draft").click();
  expect(loadWeek()?.days[0]).toMatchObject({ preset: "tempo" });
  byId("week-save").click();
  expect(loadWeek()?.days[0]).toMatchObject({ preset: "hills", minutes: 40, variant: "hot" });
  expect(byId("week-label").textContent).toBe("Training week");
  const day = vi.spyOn(Date.prototype, "getDay").mockReturnValue(1);
  window.dispatchEvent(new Event("focus"));
  expect(byId("week-preview").hidden).toBe(false);
  byId("week-preview").click();
  expect(preview).toHaveBeenLastCalledWith(
    expect.objectContaining({ preset: "hills", minutes: 40, variant: "hot" }),
  );
  day.mockReturnValue(0);
  byId("week-preview").click();
  expect(preview).toHaveBeenCalledTimes(2);
  expect(byId("week-preview").hidden).toBe(true);
  expect(byId("week-today").textContent).toBe("Today · Rest");
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("Full");
  });
  byId("week-save").click();
  expect(byId("week-status").textContent).toContain("Could not save");
});
