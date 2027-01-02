import { describe, expect, it } from "vitest";
import type { RideSample } from "../src/ride";
import { liveChartData } from "../src/ui/live-chart";

function sample(seconds: number, watts: number | null, heartRate?: number | null): RideSample {
  return { seconds, watts, heartRate, cadence: null, speed: null, target: 150 };
}

describe("live ride chart", () => {
  it("starts empty and keeps missing heart rate distinct from zero power", () => {
    expect(liveChartData([], 0, "erg")).toMatchObject({
      start: 0,
      end: 120,
      power: "",
      heartRate: "",
      target: "",
      latestPower: null,
      latestHeartRate: null,
    });
    const chart = liveChartData([sample(1, 0)], 1, "erg");
    expect(chart.power).toBe("M5.0,136.0L5.0,136.0");
    expect(chart.heartRate).toBe("");
    expect(chart.latestPower).toBe(0);
    expect(chart.latestHeartRate).toBeNull();
  });

  it("omits zero pulse, keeps recent history on a dropout and restores fresh readings", () => {
    const zero = sample(1, 100, 0);
    const pulse = sample(2, 100, 139);
    const lost = sample(3, 100, 0);
    expect(liveChartData([zero], 1, "erg")).toMatchObject({ latestHeartRate: null, heartRate: "" });
    const history = liveChartData([zero, pulse, lost], 3, "erg");
    expect(history.latestHeartRate).toBeNull();
    expect(history.heartRate).toBe(liveChartData([pulse], 2, "erg").heartRate);
    expect(liveChartData([pulse, lost], 123, "erg").heartRate).toBe("");
    expect(liveChartData([pulse, lost, sample(4, 110, 145)], 4, "erg").latestHeartRate).toBe(145);
  });

  it("plots watts and BPM against separate scales without clipping peaks", () => {
    const chart = liveChartData([sample(1, 720, 211), sample(2, 600, 190)], 2, "erg");
    expect(chart.powerMax).toBe(750);
    expect(chart.heartRateMax).toBe(220);
    expect(chart.power).toContain("M5.0,9.3L5.0,9.3 L10.0,30.4");
    expect(chart.heartRate).toContain("M5.0,9.4");
    expect(chart.latestHeartRate).toBe(190);
  });

  it("leaves gaps for absent readings and long sample gaps", () => {
    const chart = liveChartData(
      [sample(1, 100, 120), sample(2, null, null), sample(3, 100, 120), sample(10, 100, 120)],
      10,
      "erg",
    );
    expect(chart.power.match(/M/g)).toHaveLength(3);
    expect(chart.heartRate.match(/M/g)).toHaveLength(3);
    expect(chart.target.match(/M/g)).toHaveLength(2);
    expect(liveChartData([sample(1, 100, 120)], 10, "erg").latestHeartRate).toBeNull();
  });

  it("rejects isolated spikes and zeros around 105 W and follows sustained changes", () => {
    const samples = [104, 105, 0, 106, 610, 105, 105, 0, 0].map((value, i) =>
      sample(i + 1, value, 135 + i),
    );
    const raw = structuredClone(samples);
    const shown = samples.map((s) => liveChartData(samples, s.seconds, "erg").latestPower);
    expect(shown).toEqual([104, 105, 104, 105, 106, 106, 105, 105, 0]);
    const chart = liveChartData(samples, 9, "erg");
    expect(chart.powerMax).toBe(200);
    expect(chart.latestHeartRate).toBe(143);
    expect(chart.power).toContain("L45.0,136.0");
    expect(samples).toEqual(raw);
  });
  it("resets after breaks, delayed readings, missing values and duplicate times", () => {
    const latest = (...rows: RideSample[]): number | null =>
      liveChartData(rows, 12, "erg").latestPower;
    const start = [sample(8, 105), sample(9, 105)];
    expect(latest(...start, sample(10, null))).toBeNull();
    expect(latest(...start, sample(10, null), sample(11, 80))).toBe(80);
    expect(latest(...start, sample(12, 80))).toBe(80);
    expect(latest(...start, sample(9, 80))).toBe(80);
    const resumed = { ...sample(10, 80), signalBreak: true };
    expect(latest(...start, resumed)).toBe(80);
    expect(latest(...start, resumed, sample(11, 82))).toBe(82);
    expect(liveChartData([...start, resumed], 10, "erg").power.match(/M/g)).toHaveLength(2);
  });
  it("keeps a rolling point stable when its prior readings scroll off the left edge", () => {
    const samples = [sample(1, 105), sample(2, 105), sample(3, 0)];
    expect(liveChartData(samples, 123, "erg").power).toBe("M0.0,66.7L0.0,66.7");
  });

  it("scrolls by active seconds and excludes expired or future samples", () => {
    const chart = liveChartData(
      [sample(1, 900, 250), sample(121, 100, 120), sample(240, 150, 140), sample(241, 800, 240)],
      240,
      "erg",
    );
    expect(chart.start).toBe(120);
    expect(chart.end).toBe(240);
    expect(chart.powerMax).toBe(200);
    expect(chart.heartRateMax).toBe(200);
    expect(chart.power).toContain("M5.0,70.0");
    expect(chart.power).toContain("M600.0,37.0");
    expect(chart.latestHeartRate).toBe(140);
  });

  it.each(["terrain", "resistance"] as const)("hides the ERG target for %s", (mode) => {
    const reading = { ...sample(1, 100, 120), target: 1000 };
    expect(liveChartData([reading], 1, mode)).toMatchObject({ target: "", powerMax: 200 });
    expect(liveChartData([reading], 1, "erg").powerMax).toBe(1050);
  });

  it("restores the same chart from saved samples and holds while active time is paused", () => {
    const samples = [sample(1, 100, 120), sample(2, 130, 121)];
    const before = liveChartData(samples, 2, "erg");
    const restored: RideSample[] = JSON.parse(JSON.stringify(samples));
    expect(liveChartData(restored, 2, "erg")).toEqual(before);
    expect(samples).toEqual(restored);
  });
});
