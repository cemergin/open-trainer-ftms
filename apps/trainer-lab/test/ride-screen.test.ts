// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { byId } from "../src/ui/dom";
import { listRides, loadCheckpoint } from "../src/services";

// Exercise the actual entry point, controls, simulator and store. Canvas rendering
// runs separately in Chromium against the production build.
vi.mock("../src/ui/arcade", () => ({ mountArcade: () => () => undefined }));

it("validates setup, records active time across interval edits and resets for another ride", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("scrollTo", vi.fn());
  try {
    document.documentElement.innerHTML = readFileSync("index.html", "utf8");
    await import("../src/main");
    const start = byId("start", HTMLButtonElement);
    const watts = byId("base-power", HTMLInputElement);
    expect(start.disabled).toBe(true);
    const mode = byId("ride-mode", HTMLSelectElement);
    mode.value = "terrain";
    mode.dispatchEvent(new Event("change"));
    expect(byId("preview-stats").textContent).toContain("no power target");
    expect(byId("peak-value").textContent).toBe("30:00");
    expect(byId("workout-profile").getAttribute("aria-label")).not.toContain(" W");
    mode.value = "erg";
    mode.dispatchEvent(new Event("change"));
    byId("workout-options").querySelector<HTMLInputElement>('input[value="free"]')?.click();
    expect(byId("peak-value").textContent).toBe("Open");
    expect(byId("duration", HTMLSelectElement).disabled).toBe(true);
    byId("workout-options").querySelector<HTMLInputElement>('input[value="endurance"]')?.click();
    byId("connect-simulator").click();
    await vi.advanceTimersByTimeAsync(500);
    expect(start.disabled).toBe(false);
    const pair = byId("pair-pulse", HTMLButtonElement);
    expect(pair.textContent).toBe("Use demo heart rate");
    pair.click();
    await vi.advanceTimersByTimeAsync(500);
    expect(pair.disabled).toBe(true);
    expect(pair.textContent).toContain("Monitor selected");
    watts.value = "605";
    watts.dispatchEvent(new Event("input"));
    expect(start.disabled).toBe(true);
    expect(byId("action-hint").textContent).toContain("25–600 W");
    watts.value = "150";
    watts.dispatchEvent(new Event("input"));
    start.click();
    await vi.advanceTimersByTimeAsync(2500);
    expect(byId("ride-state").textContent).toContain("RIDING");
    expect(byId("target-detail").textContent).toBe("Target 90 W");
    expect(pair.hidden).toBe(true);
    byId("pause").click();
    await vi.advanceTimersByTimeAsync(250);
    expect(byId("ride-state").textContent).toBe("PAUSED");
    const activeSeconds = loadCheckpoint()?.record.seconds;
    expect(activeSeconds).toBeGreaterThan(0);
    byId("skip-interval").click();
    expect(byId("skip-interval").textContent).toContain("Confirm");
    expect(byId("step-count").textContent).toBe("INTERVAL 1 / 3");
    await vi.advanceTimersByTimeAsync(5100);
    expect(byId("skip-interval").textContent).toBe("Skip interval →");
    byId("skip-interval").click();
    byId("skip-interval").click();
    await vi.advanceTimersByTimeAsync(250);
    expect(byId("step-count").textContent).toBe("INTERVAL 2 / 3");
    expect(byId("target-detail").textContent).toBe("Target 150 W");
    byId("extend-interval").click();
    await vi.advanceTimersByTimeAsync(5000);
    const saved = loadCheckpoint();
    expect(saved?.record.seconds).toBe(activeSeconds);
    expect(saved?.workout.seconds).toBe(1860);
    expect(saved?.record.workoutElapsed).toBeGreaterThan(100);
    byId("stop").click();
    await vi.advanceTimersByTimeAsync(500);
    expect(loadCheckpoint()).toBeNull();
    expect(listRides()).toMatchObject([
      { seconds: activeSeconds, simulator: true, completed: false },
    ]);
    expect(byId("summary-title").textContent).toBe("Demo results");
    const rating = byId("effort-value", HTMLSelectElement);
    expect(rating.disabled).toBe(false);
    for (const value of ["4", "", "7"]) {
      rating.value = value;
      rating.dispatchEvent(new Event("change"));
      await vi.advanceTimersByTimeAsync(250);
      expect(listRides()[0]?.effortRating).toBe(value ? Number(value) : undefined);
    }
    expect(byId("ride-history").textContent).toContain("Effort 7/10");
    expect(byId("finish-photo").hidden).toBe(false);
    byId("new-ride").click();
    expect(start.disabled).toBe(false);
    expect(byId("summary-title").textContent).toBe("Your last saved ride");
    expect(byId("finish-photo").hidden).toBe(true);
    const again = [...byId("ride-history").querySelectorAll("button")].find(
      (button) => button.textContent === "Ride again",
    );
    expect(again).toBeDefined();
    again?.click();
    expect(byId("custom-workout").textContent).toContain("Steady ride");
    expect(byId("ride-state").textContent).not.toContain("RIDING");
    start.click();
    await vi.advanceTimersByTimeAsync(500);
    expect(byId("total-time").textContent).toContain("31:00");
    byId("stop").click();
    await vi.advanceTimersByTimeAsync(500);
    byId("disconnect").click();
    await vi.advanceTimersByTimeAsync(500);
    byId("guided-demo").click();
    await vi.advanceTimersByTimeAsync(750);
    expect(byId("ride-state").textContent).toContain("RIDING");
    expect(byId("step-name").textContent).toContain("Green means on target");
  } finally {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it("compares like-for-like rides, validates FTP and keeps power gaps visible", async () => {
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  const { showAnalysis } = await import("../src/ui/ride-analysis");
  const ride = {
    version: 1 as const,
    startedAt: "2026-01-02T00:00:00Z",
    name: "Morning",
    simulator: false,
    seconds: 4,
    distanceKm: 0.01,
    workKj: 0.3,
    averagePower: 100,
    completed: true,
    samples: [100, null, 100, 100].map((watts, index) => ({
      watts,
      seconds: index + 1,
      target: 100,
      speed: null,
      cadence: 80,
    })),
  };
  const other = { ...ride, name: "Yesterday", startedAt: "2026-01-01T00:00:00Z" };
  const panel = byId("analysis-panel", HTMLDetailsElement);
  panel.scrollIntoView = vi.fn();
  showAnalysis(ride, [
    ride,
    other,
    { ...ride, simulator: true, startedAt: "2025-12-31T00:00:00Z" },
  ]);
  expect(panel.open).toBe(true);
  const compare = byId("compare-ride", HTMLSelectElement);
  expect([...compare.options].map((option) => option.value)).toEqual(["", other.startedAt]);
  compare.value = other.startedAt;
  compare.dispatchEvent(new Event("change"));
  expect(byId("analysis-note").textContent).toContain("Comparison: Yesterday");
  const chart = byId("analysis-chart");
  expect(chart.textContent).toContain("ERG target");
  expect(chart.textContent).toContain("Comparison");
  expect(chart.textContent).toContain("00:04");
  expect(chart.textContent).toContain("0–100 W");
  const paths = byId("analysis-chart").querySelectorAll("path");
  expect(paths).toHaveLength(3);
  expect(paths[2]?.getAttribute("d")?.match(/[ML]/g)).toEqual(["M", "M", "L"]);
  const ftp = byId("analysis-ftp", HTMLInputElement);
  const zones = byId("analysis-zones");
  expect(zones.textContent).toContain("Enter your FTP");
  ftp.value = "601";
  ftp.dispatchEvent(new Event("input"));
  expect(zones.textContent).toContain("25 to 600 W");
  ftp.value = "200";
  ftp.dispatchEvent(new Event("input"));
  expect(zones.children).toHaveLength(7);
  expect(zones.firstElementChild?.textContent).toContain("0–110 W");
  expect(zones.firstElementChild?.lastElementChild?.textContent).toBe("00:03");
  showAnalysis({ ...ride, controlMode: "terrain" }, []);
  expect(chart.textContent).not.toContain("ERG target");
  expect(chart.textContent).not.toContain("Comparison");
  expect(chart.querySelectorAll("path")).toHaveLength(1);
});
