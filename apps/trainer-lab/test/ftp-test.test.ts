import { createMockTrainer } from "@open-trainer/ftms/testing";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { ftpResult } from "../src/ftp-test";
import { Ride, type RideRecord } from "../src/ride";
import { createSession } from "../src/sessions";

const trainer = { source: "trainer", simulator: false, sensorName: null } as const;
const meter = { source: "external", simulator: false, sensorName: "Crank" } as const;
const sources = { power: trainer, cadence: trainer, heartRate: trainer };
let record: RideRecord;

beforeAll(async () => {
  vi.useFakeTimers();
  let ms = 0;
  const device = createMockTrainer({
    sample: () => ({ powerWatts: ms > 2_700_250 && ms <= 3_900_250 ? 210 : 95 }),
  });
  // Treat mock notifications as real for this recording, then separately
  // verify that a ride with the demo flag never yields an estimate.
  const ride = new Ride(
    device,
    false,
    () => ms,
    undefined,
    () => sources,
  );
  try {
    await device.connect();
    await ride.start(createSession("ftp-test"), { controlMode: "resistance" });
    for (ms = 140; ms <= 4_500_250; ms += 250) {
      vi.advanceTimersByTime(250);
      await ride.tick();
    }
    record = ride.record();
  } finally {
    ride.dispose();
    await device.disconnect();
    vi.useRealTimers();
  }
});

describe("20-minute FTP estimate", () => {
  it("selects the timed effort from a real ride clock with fractional ticks", () => {
    expect(record.samples[2700]).toMatchObject({ seconds: 2700.14, watts: 95 });
    expect(record.samples[3900]).toMatchObject({ seconds: 3900.14, watts: 210 });
    expect(ftpResult(record)).toEqual({ average: 210, estimate: 200 });
    expect(ftpResult({ ...record, plan: createSession("base") })).toBeUndefined();
  });

  it("weights uneven sample times, counts measured zeroes and rounds only at the end", () => {
    const samples = record.samples.map((s, i) => ({
      ...s,
      seconds: i + (i % 2 ? 0.2 : 0),
      watts: i % 2 ? 240 : 0,
    }));
    expect(ftpResult({ ...record, samples })).toEqual({ average: 144, estimate: 137 });
    for (const [i, sample] of samples.entries()) {
      sample.seconds = i;
      sample.watts = i <= 3360 ? 202 : 201;
    }
    expect(ftpResult({ ...record, samples })).toEqual({ average: 202, estimate: 191 });
  });

  it("rejects demo, interrupted, ERG, skipped and edited tests", () => {
    const plan = createSession("ftp-test");
    plan.steps = plan.steps.map((step) => ({ ...step, watts: 50 }));
    for (const changes of [
      { simulator: true },
      { testInterrupted: true },
      { completed: false, seconds: 3899, workoutElapsed: 3899 },
      { controlMode: "erg" },
      { seconds: 4499 },
      { workoutElapsed: 4501 },
      { plan },
    ] satisfies Partial<RideRecord>[]) {
      expect(ftpResult({ ...record, ...changes })).toHaveProperty("reason");
    }
  });

  it("requires one physical power source but allows changing other sensors", () => {
    const first = { seconds: 0, sources: { ...sources, power: meter } };
    const changed = { seconds: 3030, sources: { ...first.sources, cadence: meter } };
    expect(ftpResult({ ...record, sourceChanges: [first, changed] })).toHaveProperty("estimate");
    for (const power of [
      trainer,
      { ...meter, simulator: true },
      { ...meter, sensorName: "Pedals" },
    ]) {
      const sourceChanges = [first, { seconds: 3030, sources: { ...sources, power } }];
      expect(ftpResult({ ...record, sourceChanges })).toHaveProperty("reason");
    }
    const withoutSource = { ...record };
    delete withoutSource.sourceChanges;
    expect(ftpResult(withoutSource)).toHaveProperty("reason");
  });

  it("keeps the timed effort through a short browser stall or interrupted cool-down", () => {
    const samples = record.samples.filter((_, i) => i !== 3300 && i <= 3900);
    expect(
      ftpResult({
        ...record,
        seconds: 3900.14,
        workoutElapsed: 3900.14,
        measuredSeconds: 3900,
        completed: false,
        samples,
      }),
    ).toEqual({ estimate: 200, average: 210 });
    const after = [
      ...(record.sourceChanges ?? []),
      { seconds: 3902, sources: { ...sources, power: meter } },
    ];
    expect(ftpResult({ ...record, sourceChanges: after })).toHaveProperty("estimate");
    const earlyGap = record.samples.filter((_, i) => i !== 2701);
    expect(ftpResult({ ...record, samples: earlyGap })).toHaveProperty("estimate");
  });
  it("separates timing gaps from broken power, incomplete coverage and missing endpoints", () => {
    const samples = record.samples;
    for (const missing of [[3300, 3301], [3900]]) {
      expect(
        ftpResult({ ...record, samples: samples.filter((_, i) => !missing.includes(i)) }),
      ).toEqual({ reason: expect.stringContaining("recording clock") });
    }
    for (const invalid of [
      { signalBreak: true },
      { watts: null },
      { watts: NaN },
      { watts: -1 },
      { watts: 65535 },
      { seconds: 3299.8 },
      { intervalIndex: 0 },
      { intervalName: "Cool down" },
      { target: 150 },
    ]) {
      const altered = samples.map((s, i) => (i === 3300 ? { ...s, ...invalid } : s));
      expect(ftpResult({ ...record, samples: altered })).toHaveProperty("reason");
    }
    for (const measuredSeconds of [1199, 4501, NaN])
      expect(ftpResult({ ...record, measuredSeconds })).toHaveProperty("reason");
  });

  it("never clamps a result into the settings range", () => {
    for (const watts of [25, 640]) {
      const samples = record.samples.map((s) => ({ ...s, watts }));
      expect(ftpResult({ ...record, samples })).toEqual({
        reason: expect.stringContaining("25–600 W"),
      });
    }
  });
});
