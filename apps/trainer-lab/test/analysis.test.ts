import { intervals, powerSummary, efficiencyChange } from "../src/ride-insights";
import { describe, expect, it } from "vitest";
import { analyzeRide, zoneRange } from "../src/analysis";
import type { RideRecord, RideSample } from "../src/ride";

function record(samples: RideSample[], overrides: Partial<RideRecord> = {}): RideRecord {
  return {
    version: 1,
    startedAt: "2026-09-27T12:00:00Z",
    name: "Analysis test",
    simulator: false,
    seconds: 30,
    distanceKm: 0,
    averagePower: null,
    workKj: 0,
    completed: false,
    samples,
    ...overrides,
  };
}
function sample(
  seconds: number,
  watts: number | null,
  cadence: number | null,
  target = 100,
): RideSample {
  return { seconds, watts, cadence, target, speed: null };
}

describe("ride analysis", () => {
  it("weights measured intervals, excludes gaps and duplicate timestamps, and keeps real zero readings", () => {
    const analysis = analyzeRide(
      record([
        sample(1, 100, 80),
        sample(3, 200, 100, 200),
        sample(4, null, null),
        sample(10, 500, 200),
        sample(12, 0, 0),
        sample(12, 500, 200),
        sample(13, 210, 90, 200),
      ]),
    );
    expect(analysis.measuredSeconds).toBe(6);
    expect(analysis.zones).toEqual([3, 0, 0, 3, 0, 0, 0]);
    expect(analysis.zones.reduce((sum, seconds) => sum + seconds, 0)).toBe(
      analysis.measuredSeconds,
    );
    expect(analysis.peakPower).toBe(210);
    expect(analysis.targetSeconds).toBe(3);
    expect(analysis.onTargetSeconds).toBe(1);
    expect(analysis.targetError).toBeCloseTo(200 / 3);
    expect(analysis.cadenceMean).toBeCloseTo(370 / 6);
    expect(analysis.cadenceDeviation).toBeCloseTo(Math.sqrt(34500 / 6 - (370 / 6) ** 2));
  });

  it("reports measured power but no pocket score while ERG is held", () => {
    const held = Array.from({ length: 15 }, (_, i) => ({
      ...sample(i + 1, 100, 85),
      plannedTarget: 180,
      ergState: "missing-signal" as const,
    }));
    expect(analyzeRide(record(held))).toMatchObject({
      heldSeconds: 15,
      targetSeconds: 0,
      onTargetSeconds: 0,
      targetError: null,
      peakPower: 100,
      measuredSeconds: 15,
    });
    expect(
      analyzeRide(
        record([
          ...held,
          { ...sample(16, 180, 85, 180), plannedTarget: 180, ergState: "settling" },
          { ...sample(17, 177, 85, 180), plannedTarget: 180 },
        ]),
      ),
    ).toMatchObject({
      heldSeconds: 15,
      settlingSeconds: 1,
      targetSeconds: 1,
      onTargetSeconds: 1,
      targetError: 3,
    });
  });
  it("uses FTP boundaries for all seven power zones", () => {
    expect(zoneRange(0, 201)).toBe("0–110 W");
    expect(zoneRange(1, 201)).toBe("111–150 W");
    expect(zoneRange(6, 201)).toBe("302+ W");
    const analysis = analyzeRide(
      record(
        [110, 150, 180, 210, 240, 300, 301].map((watts, index) => sample(index + 1, watts, null)),
      ),
      200,
    );
    expect(analysis.zones).toEqual([1, 1, 1, 1, 1, 1, 1]);
  });

  it("separates no data from measured zero and calculates cadence without power", () => {
    const missing = analyzeRide(record([sample(1, null, null)]));
    expect(missing).toMatchObject({
      measuredSeconds: 0,
      peakPower: null,
      targetError: null,
      cadenceMean: null,
      cadenceDeviation: null,
    });
    const zero = analyzeRide(record([sample(1, 0, 0)]));
    expect(zero).toMatchObject({
      measuredSeconds: 1,
      peakPower: 0,
      cadenceMean: 0,
      cadenceDeviation: 0,
      targetError: 100,
    });
    const cadence = analyzeRide(record([sample(1, null, 50), sample(4, null, 100)]));
    expect(cadence.measuredSeconds).toBe(0);
    expect(cadence.cadenceMean).toBe(87.5);
    expect(cadence.cadenceDeviation).toBeCloseTo(Math.sqrt(468.75));
  });

  it.each(["resistance", "terrain"] as const)(
    "does not interpret a %s level as an ERG target",
    (controlMode) => {
      const analysis = analyzeRide(record([sample(1, 100, 80, 100)], { controlMode }));
      expect(analysis.measuredSeconds).toBe(1);
      expect(analysis.peakPower).toBe(100);
      expect(analysis.targetSeconds).toBe(0);
      expect(analysis.onTargetSeconds).toBe(0);
      expect(analysis.targetError).toBeNull();
    },
  );

  it("supports legacy ERG records and excludes steps with a zero target from target accuracy", () => {
    const analysis = analyzeRide(record([sample(1, 99, 80), sample(2, 0, 80, 0)]));
    expect(analysis.measuredSeconds).toBe(2);
    expect(analysis.targetSeconds).toBe(1);
    expect(analysis.onTargetSeconds).toBe(1);
    expect(analysis.targetError).toBe(1);
  });

  it.each([0, 24, 601, NaN, Infinity])("rejects invalid FTP %s", (ftp) => {
    expect(() => analyzeRide(record([]), ftp)).toThrow(/FTP/);
  });
});

describe("power estimates and interval splits", () => {
  const steady = Array.from({ length: 1200 }, (_, i) => ({
    ...sample(i + 1, 150, 80),
    heartRate: i < 600 ? 100 : 125,
    intervalIndex: i < 600 ? 0 : 1,
    intervalName: "Level",
  }));
  const ride = record(steady, { seconds: 1200 });
  it("integrates the 30-second windows and power/heart ratio by active seconds", () => {
    expect(powerSummary(ride, 200)).toEqual({
      weighted: 150,
      factor: 0.75,
      load: expect.closeTo(18.75, 8),
    });
    expect(powerSummary(ride)).toEqual({ weighted: 150 });
    expect(efficiencyChange(ride)).toBeCloseTo(20);
    expect(intervals(ride)).toMatchObject([
      { index: 0, watts: 150, heart: 100, cadence: 80, measured: 600 },
      { index: 1, watts: 150, heart: 125, cadence: 80, measured: 600 },
    ]);
  });
  it("keeps power analytics when only the heart-rate source changes", () => {
    const trainer = { source: "trainer" as const, sensorName: null, simulator: false };
    const sources = { power: trainer, heartRate: trainer, cadence: trainer };
    const sensor = { ...trainer, source: "external" as const, sensorName: "Meter" };
    const switched = (metric: keyof typeof sources): RideRecord => ({
      ...ride,
      sourceChanges: [
        { seconds: 0, sources },
        { seconds: 600, sources: { ...sources, [metric]: sensor } },
      ],
    });
    expect(powerSummary(switched("heartRate"), 200)).toEqual(powerSummary(ride, 200));
    expect(efficiencyChange(switched("heartRate"))).toBeNull();
    expect(powerSummary(switched("power"), 200)).toBeNull();
    expect(efficiencyChange(switched("cadence"))).toBeCloseTo(20);
  });
  it("does not report training load for missing data or short rides", () => {
    for (const data of [
      record([]),
      record(steady.slice(10), { seconds: 1200 }),
      record(steady.slice(0, -1), { seconds: 1200 }),
      record([sample(1, null, 80), ...steady.slice(1)], { seconds: 1200 }),
    ]) {
      expect(powerSummary(data, 200)).toBeNull();
      expect(efficiencyChange(data)).toBeNull();
    }
  });
  it("weights irregular sample durations, preserves zeros and omits absent metrics", () => {
    const entry = { ...sample(0.5, 0, null), intervalIndex: 0 };
    const rows = intervals(
      record([
        entry,
        entry,
        { ...entry, seconds: 2, watts: 200 },
        { ...entry, seconds: 3, watts: null },
        { ...entry, seconds: 10, watts: 99 },
      ]),
    );
    expect(rows).toMatchObject([
      { name: "Interval", watts: 150, measured: 2, heart: null, cadence: null },
    ]);
  });
  it("allows five active seconds to settle without discarding measured power", () => {
    const result = analyzeRide(
      record(Array.from({ length: 7 }, (_, i) => sample(i + 1, 100, 85, i ? 200 : 100))),
    );
    expect(result).toMatchObject({
      measuredSeconds: 7,
      targetSeconds: 2,
      onTargetSeconds: 1,
      targetError: 50,
    });
  });
});
