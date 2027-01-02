import { createSession } from "../src/sessions";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createMockTrainer,
  MockFtmsTransport,
  FaultInjectionFtmsTransport,
  type TransportFault,
} from "@open-trainer/ftms/testing";
import { FTMS_UUIDS } from "@open-trainer/ftms/raw";
import { createTrainer } from "@open-trainer/ftms/transport";
import type { Trainer, TrainerTelemetry } from "@open-trainer/ftms";
import { Ride, type RideRecord } from "../src/ride";
import { spiceWorkout } from "../src/workout-spice";
import {
  createWorkout,
  currentStep,
  suggestedTarget,
  trainerWatts,
  WORKOUT_OPTIONS,
} from "../src/workout";

let trainers: Trainer[];
beforeEach(() => {
  trainers = [];
  vi.useFakeTimers();
});
afterEach(async () => {
  for (const trainer of trainers) await trainer.disconnect();
  vi.useRealTimers();
});
async function setup(
  delay = 0,
  faults: TransportFault[] = [],
): Promise<{
  trainer: Trainer;
  transport: MockFtmsTransport;
  ride: Ride;
  tick: (seconds: number, telemetry?: Partial<TrainerTelemetry>) => Promise<void>;
  setClock: (ms: number) => void;
}> {
  const transport = new MockFtmsTransport({ controlResponseDelayMs: delay });
  const trainer = createTrainer(
    faults.length ? new FaultInjectionFtmsTransport(transport, faults) : transport,
    { commandTimeoutMs: 500 },
  );
  trainers.push(trainer);
  await trainer.connect();
  let clock = 0;
  const ride = new Ride(trainer, true, () => clock);
  const tick = async (seconds: number, telemetry?: Partial<TrainerTelemetry>): Promise<void> => {
    clock += seconds * 1000;
    await vi.advanceTimersByTimeAsync(250);
    if (trainer.telemetry.current) Object.assign(trainer.telemetry.current, telemetry);
    const pending = ride.tick();
    await vi.advanceTimersByTimeAsync(delay * 5);
    await pending;
  };
  return {
    trainer,
    transport,
    ride,
    tick,
    setClock: (ms: number) => {
      clock = ms;
    },
  };
}
const stopped = { instantaneousCadenceRpm: 0, instantaneousPowerWatts: 0 };
const shortWorkout = {
  name: "Test ride",
  seconds: 6,
  steps: [
    { name: "Warm up", seconds: 2, watts: 60, effort: "easy" as const },
    { name: "Steady", seconds: 2, watts: 120, effort: "steady" as const },
    { name: "Cool down", seconds: 2, watts: 50, effort: "easy" as const },
  ],
};
const rampWorkout = {
  name: "Ramp ride",
  seconds: 8,
  steps: [
    { name: "Build", seconds: 4, watts: 100, endWatts: 200, effort: "hard" as const },
    { name: "Recover", seconds: 4, watts: 80, effort: "easy" as const },
  ],
};

describe("workout plans", () => {
  it("adds up to the chosen duration, including all five efforts", () => {
    for (const mode of ["endurance", "intervals"] as const) {
      for (const minutes of [15, 30, 45, 60]) {
        const workout = createWorkout(mode, minutes, 100);
        expect(workout.steps.reduce((sum, step) => sum + step.seconds, 0)).toBe(minutes * 60);
        expect(currentStep(workout, 0).step.name).toBe("Warm up");
        expect(currentStep(workout, minutes * 60).step.name).toBe("Cool down");
      }
    }
    expect(
      createWorkout("intervals", 30, 100).steps.filter((step) => step.effort === "hard"),
    ).toHaveLength(5);
    expect(createWorkout("free", 30, 100).seconds).toBeNull();
  });
  it("uses the next interval exactly at its boundary", () => {
    expect(currentStep(shortWorkout, 1.99).step.watts).toBe(60);
    expect(currentStep(shortWorkout, 2).step.watts).toBe(120);
  });
  it("provides distinct, complete ERG profiles for all timed presets", () => {
    const profiles = new Set<string>();
    for (const option of WORKOUT_OPTIONS.filter((option) => option.id !== "free")) {
      for (const minutes of [10, 30, 120]) {
        const workout = createWorkout(option.id, minutes, 100);
        expect(workout.name).toBe(option.name);
        expect(workout.steps.reduce((total, step) => total + step.seconds, 0)).toBeCloseTo(
          minutes * 60,
        );
        expect(workout.steps.every((step) => step.seconds > 0 && step.watts > 0)).toBe(true);
      }
      profiles.add(
        createWorkout(option.id, 30, 100)
          .steps.map((step) => step.watts)
          .join(","),
      );
    }
    expect(profiles.size).toBe(7);
    const mountain = createWorkout("mountain", 30, 100).steps;
    expect(mountain.find((step) => step.name === "The summit")?.watts).toBe(
      Math.max(...mountain.map((step) => step.watts)),
    );
    expect(WORKOUT_OPTIONS.find((option) => option.id === "hills")?.description).toContain(
      "ERG power profile",
    );
  });
  it("suggests transparent defaults and only lowers them from previous average power", () => {
    expect(suggestedTarget("recovery")).toBe(75);
    expect(suggestedTarget("endurance", 73)).toBe(70);
    expect(suggestedTarget("endurance", 300)).toBe(100);
    expect(suggestedTarget("mountain", 10)).toBe(25);
    expect(suggestedTarget("tempo", NaN)).toBe(100);
    expect(suggestedTarget("free", 0)).toBe(100);
  });
  it("rejects invalid settings and respects trainer bounds and increments", () => {
    expect(() => createWorkout("endurance", 30, NaN)).toThrow();
    expect(() => createWorkout("endurance", 30, 0)).toThrow();
    expect(() => createWorkout("endurance", 0, 100)).toThrow();
    const range = { minimum: 25, maximum: 248, increment: 10 };
    expect(trainerWatts(100, range)).toBe(105);
    expect(trainerWatts(999, range)).toBe(245);
    expect(trainerWatts(0, range)).toBe(25);
    expect(trainerWatts(900)).toBe(600);
    expect(trainerWatts(0, { minimum: -15, maximum: 100, increment: 20 })).toBe(5);
    expect(() => trainerWatts(NaN)).toThrow();
    expect(() => trainerWatts(100, { minimum: 700, maximum: 1000, increment: 10 })).toThrow();
  });
});

function checkpoint(overrides: Partial<RideRecord> = {}): RideRecord {
  return {
    version: 1,
    startedAt: "2026-09-27T10:00:00.000Z",
    name: shortWorkout.name,
    simulator: true,
    seconds: 2,
    distanceKm: 0.02,
    averagePower: 100,
    workKj: 0.2,
    measuredSeconds: 2,
    completed: false,
    samples: [{ seconds: 2, watts: 100, cadence: 80, speed: 36, target: 60 }],
    ...overrides,
  };
}

describe("ride recovery", () => {
  it("restores paused without commands or elapsed time, then acquires control only on explicit resume", async () => {
    const { ride, transport, tick } = await setup();
    const record = checkpoint({ plannedSlot: "2026-09-27/endurance/30/classic" });
    ride.restore(shortWorkout, record, 5);
    expect(ride.record().plannedSlot).toBe(record.plannedSlot);
    await tick(90);
    await ride.adjust(5);
    expect(ride.status).toBe("paused");
    expect(ride.elapsed).toBe(2);
    expect(ride.target).toBe(130);
    expect(ride.averagePower).toBe(100);
    expect(ride.startedAt).toBe(record.startedAt);
    expect(transport.commandHistory).toEqual([]);
    await ride.resume();
    expect(transport.commandHistory).toEqual([0x00, 0x05, 0x07]);
    await tick(1, { instantaneousPowerWatts: 100, instantaneousSpeedKph: 36 });
    expect(ride.elapsed).toBe(3);
    expect(ride.workKj).toBeCloseTo(0.3);
    expect(ride.distanceKm).toBeCloseTo(0.03);
    expect(ride.record().measuredSeconds).toBe(3);
    expect(ride.averagePower).toBe(100);
    expect(ride.samples).toHaveLength(2);
    expect(ride.samples[0]).not.toBe(record.samples[0]);
  });
  it("preserves exactly measured duration when the ride had missing telemetry", async () => {
    const { ride, tick } = await setup();
    ride.restore(
      shortWorkout,
      checkpoint({ seconds: 3, workKj: 0.201, averagePower: 101, measuredSeconds: 2 }),
    );
    expect(ride.averagePower).toBe(101);
    await ride.resume();
    await tick(1, { instantaneousPowerWatts: 100 });
    expect(ride.record().measuredSeconds).toBe(3);
    expect(ride.averagePower).toBe(100);
  });
  it("supports legacy checkpoints without measured duration and zero-power samples", async () => {
    const first = await setup();
    first.ride.restore(shortWorkout, checkpoint({ measuredSeconds: undefined }));
    expect(first.ride.averagePower).toBe(100);
    expect(first.ride.record().measuredSeconds).toBe(2);
    expect(first.ride.intensity).toBe(100);
    expect(first.ride.target).toBe(120);
    const second = await setup();
    second.ride.restore(
      shortWorkout,
      checkpoint({ averagePower: 0, workKj: 0, measuredSeconds: undefined }),
    );
    expect(second.ride.averagePower).toBe(0);
  });
  it("restores intensity and the interpolated ramp target without sending hardware commands", async () => {
    const { ride, trainer, transport } = await setup();
    ride.restore(rampWorkout, checkpoint({ name: rampWorkout.name, intensity: 120 }), 10);
    expect(ride.intensity).toBe(120);
    expect(ride.target).toBe(192);
    expect(ride.controlTarget).toBe(192);
    expect(ride.status).toBe("paused");
    expect(transport.commandHistory).toEqual([]);
    const power = vi.spyOn(trainer, "setTargetPower");
    await ride.resume();
    expect(power).toHaveBeenCalledExactlyOnceWith(50);
    expect(ride.plannedTarget).toBe(192);
    expect(ride.record().intensity).toBe(120);
  });
  it("rejects completed, overrun, incompatible and corrupted checkpoints without changing the ride", async () => {
    const { ride, transport } = await setup();
    const invalid: Partial<RideRecord>[] = [
      { completed: true },
      { seconds: 6 },
      { seconds: -1 },
      { simulator: false },
      { startedAt: "bad-date" },
      { workKj: NaN },
      { measuredSeconds: 3 },
      { measuredSeconds: 0 },
      { intensity: NaN },
      { intensity: Infinity },
      { intensity: 110.5 },
      { intensity: 49 },
      { intensity: 51 },
      { intensity: 56 },
      { intensity: 149 },
      { intensity: 151 },
      { intensity: 110, controlMode: "resistance" },
      { intensity: 90, controlMode: "terrain" },
      { samples: [{ seconds: 3, watts: 100, cadence: 80, speed: 36, target: 60 }] },
    ];
    for (const override of invalid)
      expect(() => ride.restore(shortWorkout, checkpoint(override))).toThrow();
    expect(() => ride.restore({ ...shortWorkout, steps: [] }, checkpoint())).toThrow();
    expect(() => ride.restore(shortWorkout, checkpoint(), NaN)).toThrow();
    expect(ride.status).toBe("ready");
    expect(ride.elapsed).toBe(0);
    expect(ride.intensity).toBe(100);
    expect(ride.target).toBe(0);
    expect(ride.workout).toBeUndefined();
    expect(ride.samples).toEqual([]);
    expect(transport.commandHistory).toEqual([]);
  });
  it("can end while restored control acquisition is pending without issuing Start", async () => {
    const { ride, transport } = await setup(25);
    ride.restore(shortWorkout, checkpoint());
    const resume = ride.resume();
    const finish = ride.finish();
    await vi.advanceTimersByTimeAsync(150);
    await Promise.all([resume, finish]);
    expect(ride.status).toBe("finished");
    expect(transport.commandHistory).toEqual([0x00, 0x08]);
    expect(ride.elapsed).toBe(2);
  });
  it("rejects oversized recovery workouts before changing ride state", async () => {
    const { ride, transport } = await setup();
    const step = { name: "Steady", seconds: 10, watts: 100, effort: "steady" as const };
    for (const workout of [
      { ...shortWorkout, seconds: 5010, steps: Array.from({ length: 501 }, () => step) },
      { ...shortWorkout, seconds: 86401, steps: [{ ...step, seconds: 86401 }] },
      { ...shortWorkout, seconds: 86400, steps: [{ ...step, seconds: 86400.0005 }] },
    ]) {
      expect(() => ride.restore(workout, checkpoint())).toThrow();
    }
    expect(ride.status).toBe("ready");
    expect(ride.workout).toBeUndefined();
    expect(transport.commandHistory).toEqual([]);
  });

  it("rejects invalid recovered power and cadence targets before changing state or sending commands", async () => {
    const { ride, transport } = await setup();
    for (const targets of [
      { watts: 601 },
      { watts: 600.01 },
      { endWatts: 601 },
      { endWatts: -1 },
      { endWatts: NaN },
      { cadenceRpm: 0 },
      { cadenceRpm: 0.5 },
      { cadenceRpm: 251 },
      { cadenceRpm: NaN },
    ]) {
      const workout = {
        ...shortWorkout,
        steps: shortWorkout.steps.map((step) => ({ ...step, ...targets })),
      };
      expect(() => ride.restore(workout, checkpoint())).toThrow(/invalid steps/);
    }
    expect(ride.status).toBe("ready");
    expect(ride.workout).toBeUndefined();
    expect(ride.samples).toEqual([]);
    expect(transport.commandHistory).toEqual([]);
  });

  it("recovers exact power and cadence boundaries without issuing commands", async () => {
    const { ride, transport } = await setup();
    const workout = {
      ...shortWorkout,
      steps: [
        {
          name: "Build",
          seconds: 3,
          watts: 0,
          endWatts: 600,
          cadenceRpm: 1,
          effort: "hard" as const,
        },
        {
          name: "Ease",
          seconds: 3,
          watts: 600,
          endWatts: 0,
          cadenceRpm: 250,
          effort: "easy" as const,
        },
      ],
    };
    ride.restore(workout, checkpoint());
    expect(ride.status).toBe("paused");
    expect(ride.workout).toEqual(workout);
    expect(transport.commandHistory).toEqual([]);
  });

  it("recovers a workout at both the 500-interval and 24-hour limits", async () => {
    const { ride, transport } = await setup();
    const workout = {
      ...shortWorkout,
      seconds: 86400,
      steps: Array.from({ length: 500 }, (_, index) => ({
        name: "Steady",
        seconds: index === 499 ? 572 : 172,
        watts: 100,
        effort: "steady" as const,
      })),
    };
    ride.restore(workout, checkpoint());
    expect(ride.status).toBe("paused");
    expect(ride.workout?.steps).toHaveLength(500);
    expect(transport.commandHistory).toEqual([]);
  });
  it("can explicitly end a recovered paused ride without starting the trainer", async () => {
    const { ride, transport } = await setup();
    ride.restore(shortWorkout, checkpoint());
    await ride.finish();
    expect(ride.status).toBe("finished");
    expect(transport.commandHistory).toEqual([0x00, 0x08]);
    expect(ride.elapsed).toBe(2);
  });
  it("still pauses for missing telemetry after a recovered ride resumes", async () => {
    const { ride, setClock } = await setup();
    const workout = createWorkout("free", 30, 100);
    ride.restore(workout, checkpoint({ name: workout.name }));
    await ride.resume();
    for (let second = 1; second <= 7; second++) {
      setClock(second * 1000);
      await ride.tick();
    }
    expect(ride.status).toBe("paused");
    expect(ride.error).toContain("No fresh trainer data");
  });
});

describe("workout-wide ride intensity", () => {
  it("scales every interval, preserves the workout, and records measured power unchanged", async () => {
    const { ride, tick } = await setup();
    const original = structuredClone(shortWorkout);
    await ride.start(shortWorkout);
    expect(ride.intensity).toBe(100);
    await tick(1, { instantaneousPowerWatts: 81, instantaneousCadenceRpm: 80 });
    await ride.adjustIntensity(20);
    expect(ride.target).toBe(72);
    await tick(1, { instantaneousPowerWatts: 81 });
    expect(ride.plannedTarget).toBe(144);
    expect(ride.target).toBe(90);
    expect(ride.samples.at(-1)).toMatchObject({ intervalIndex: 0, intervalName: "Warm up" });
    await tick(1, { instantaneousPowerWatts: 81 });
    expect(ride.samples.at(-1)).toMatchObject({
      watts: 81,
      target: 90,
      intervalIndex: 1,
      intervalName: "Steady",
    });
    expect(ride.averagePower).toBe(81);
    await tick(1);
    expect(ride.target).toBe(60);
    expect(ride.record().intensity).toBe(120);
    expect(shortWorkout).toEqual(original);
  });

  it("scales interpolated ramp power at each tick and retains intensity in later steps", async () => {
    const { ride, tick } = await setup();
    await ride.start(rampWorkout);
    await ride.adjustIntensity(-20);
    expect(ride.target).toBe(80);
    await tick(1, { instantaneousCadenceRpm: 80 });
    expect(ride.target).toBe(100);
    await tick(1);
    expect(ride.target).toBe(120);
    await tick(2);
    expect(ride.target).toBe(64);
  });

  it("clamps intensity to a five-point grid independently of the trainer power grid", async () => {
    const { ride, trainer, tick } = await setup();
    const capabilities = trainer.capabilities.current;
    if (!capabilities) throw new Error("Missing trainer capabilities.");
    capabilities.powerRange = { minimum: 25, maximum: 248, increment: 10 };
    await ride.start(createWorkout("free", 30, 200));
    await ride.adjustIntensity(1000);
    expect(ride.plannedTarget).toBe(245);
    for (let i = 0; i < 8; i++) await tick(1, { instantaneousCadenceRpm: 80 });
    expect(ride.intensity).toBe(150);
    expect(ride.target).toBe(245);
    const power = vi.spyOn(trainer, "setTargetPower");
    await ride.adjustIntensity(1);
    await ride.adjustIntensity(NaN);
    await ride.adjustIntensity(Infinity);
    await ride.adjustIntensity(-Infinity);
    expect(power).not.toHaveBeenCalled();
    await ride.adjustIntensity(-1000);
    expect(ride.intensity).toBe(50);
    expect(ride.target).toBe(105);
    await tick(1);
    await ride.adjustIntensity(5.6);
    expect(ride.intensity).toBe(55);
    expect(ride.target).toBe(115);
    await ride.adjustIntensity(-5.6);
    expect(ride.intensity).toBe(50);
    expect(ride.record().intensity).toBe(50);
  });

  it("updates a paused target without hardware commands and ramps toward it on resume", async () => {
    const { ride, trainer } = await setup();
    await ride.start(shortWorkout);
    await ride.pause();
    const power = vi.spyOn(trainer, "setTargetPower");
    await ride.adjustIntensity(10);
    expect(ride.target).toBe(66);
    await ride.skipInterval();
    expect(ride.target).toBe(132);
    expect(ride.controlTarget).toBe(132);
    expect(power).not.toHaveBeenCalled();
    await ride.resume();
    expect(power).toHaveBeenCalledExactlyOnceWith(50);
    expect(ride.plannedTarget).toBe(132);
  });

  it("retains physical watt adjustment semantics after intensity has changed", async () => {
    const { ride, trainer, tick } = await setup();
    const capabilities = trainer.capabilities.current;
    if (!capabilities) throw new Error("Missing trainer capabilities.");
    capabilities.powerRange = { minimum: 25, maximum: 248, increment: 10 };
    await ride.start(createWorkout("free", 30, 100));
    await tick(1, { instantaneousCadenceRpm: 80 });
    await ride.adjustIntensity(20);
    await tick(1);
    expect(ride.target).toBe(125);
    await ride.adjust(5);
    expect(ride.plannedTarget).toBe(135);
    await tick(1);
    expect(ride.target).toBe(135);
    await ride.pause();
    await ride.adjust(-5);
    expect(ride.target).toBe(125);
    await ride.resume();
    expect(ride.target).toBe(45);
    expect(ride.plannedTarget).toBe(125);
    await ride.adjust(1000);
    expect(ride.plannedTarget).toBe(245);
    for (let i = 0; i < 10; i++) await tick(1, { instantaneousCadenceRpm: 80 });
    expect(ride.target).toBe(245);
  });

  it("records the ERG reference separately from the warmup target and intensity", async () => {
    const { ride } = await setup();
    await ride.start(createWorkout("endurance", 15, 100));
    await ride.adjustIntensity(-10);
    expect(ride.record()).toMatchObject({ referenceWatts: 100, intensity: 90 });
    expect(ride.target).toBe(54);
  });

  it.each(["resistance", "terrain"] as const)(
    "ignores intensity changes for %s control",
    async (controlMode) => {
      const { ride, transport } = await setup();
      await ride.start({ ...shortWorkout, referenceWatts: 100 }, { controlMode });
      expect(ride.record().referenceWatts).toBeUndefined();
      const commands = [...transport.commandHistory];
      await ride.adjustIntensity(10);
      expect(ride.intensity).toBe(100);
      expect(ride.record().intensity).toBe(100);
      expect(transport.commandHistory).toEqual(commands);
      await ride.pause();
      await ride.adjustIntensity(-10);
      expect(ride.intensity).toBe(100);
    },
  );

  it("ignores intensity changes before starting and after finishing", async () => {
    const { ride, transport } = await setup();
    await ride.adjustIntensity(10);
    expect(ride.intensity).toBe(100);
    expect(transport.commandHistory).toEqual([]);
    await ride.start(shortWorkout);
    await ride.finish();
    const commands = [...transport.commandHistory];
    await ride.adjustIntensity(10);
    expect(ride.intensity).toBe(100);
    expect(transport.commandHistory).toEqual(commands);
  });

  it("ignores busy changes and lets Stop win over a pending intensity command", async () => {
    const { ride, transport, tick } = await setup(25);
    const start = ride.start(shortWorkout);
    await ride.adjustIntensity(10);
    expect(ride.intensity).toBe(100);
    await vi.advanceTimersByTimeAsync(100);
    await start;
    await tick(1, { instantaneousCadenceRpm: 80 });
    const adjustment = ride.adjustIntensity(10);
    expect(ride.busy).toBe(true);
    expect(ride.target).toBe(60);
    await ride.adjustIntensity(10);
    expect(ride.intensity).toBe(110);
    const stop = ride.finish();
    await vi.advanceTimersByTimeAsync(100);
    await Promise.all([adjustment, stop]);
    expect(transport.commandHistory).toEqual([0x00, 0x05, 0x07, 0x05, 0x08]);
    expect(ride.status).toBe("finished");
    expect(ride.target).toBe(60);
    expect(ride.busy).toBe(false);
  });

  it("stops and interrupts after a rejected intensity target without claiming acknowledgement", async () => {
    const { ride, trainer, tick } = await setup();
    await ride.start(shortWorkout);
    await tick(1, { instantaneousCadenceRpm: 80 });
    vi.spyOn(trainer, "setTargetPower").mockRejectedValueOnce(new Error("Power command rejected"));
    await ride.adjustIntensity(10);
    expect(ride.status).toBe("interrupted");
    expect(ride.error).toContain("Power command rejected");
    expect(trainer.activity.current).toBe("idle");
    expect(ride.target).toBe(60);
    await ride.adjustIntensity(10);
    expect(ride.intensity).toBe(110);
  });
});

describe("ride lifecycle against the FTMS simulator", () => {
  it("freezes on a trainer pause and waits for explicit resume even after a hardware start", async () => {
    const { ride, transport, tick } = await setup();
    await ride.start(shortWorkout);
    await tick(1);
    transport.emitNotification(FTMS_UUIDS.machineStatus, Uint8Array.of(0x02, 0x02));
    expect(ride.status).toBe("paused");
    transport.emitNotification(FTMS_UUIDS.machineStatus, Uint8Array.of(0x04));
    await tick(2);
    expect(ride.elapsed).toBe(1);
    expect(ride.samples).toHaveLength(1);
    expect(transport.commandHistory).toEqual([0x00, 0x05, 0x07]);
    await ride.resume();
    await tick(1);
    expect(ride.elapsed).toBe(2);
    expect(ride.plannedTarget).toBe(120);
    expect(ride.target).toBe(68);
  });

  it.each([
    ["stop", [0x02, 0x01]],
    ["unknown stop code", [0x02, 0xff]],
    ["safety stop", [0x03]],
    ["reset", [0x01]],
  ] as const)(
    "interrupts on trainer %s and stops recording and sending targets",
    async (_, bytes) => {
      const { ride, transport, tick } = await setup();
      await ride.start(shortWorkout);
      await tick(1);
      transport.emitNotification(FTMS_UUIDS.machineStatus, Uint8Array.from(bytes));
      expect(ride.status).toBe("interrupted");
      await ride.resume();
      await ride.adjustIntensity(5);
      await tick(1);
      expect(ride.elapsed).toBe(1);
      expect(ride.samples).toHaveLength(1);
      expect(ride.record().completed).toBe(false);
      expect(transport.commandHistory).toEqual([0x00, 0x05, 0x07]);
    },
  );

  it("does not send Start when a safety stop arrives during a target write", async () => {
    const { ride, transport } = await setup(25);
    const start = ride.start(shortWorkout);
    await vi.advanceTimersByTimeAsync(25);
    transport.emitNotification(FTMS_UUIDS.machineStatus, Uint8Array.of(0x03));
    await vi.advanceTimersByTimeAsync(100);
    await start;
    expect(ride.status).toBe("interrupted");
    expect(ride.error).toMatch(/safety/i);
    expect(transport.commandHistory).toEqual([0x00, 0x05]);
  });

  it("ignores a late Start acknowledgement after a trainer pause", async () => {
    const { ride, transport, tick } = await setup(25);
    const start = ride.start(shortWorkout);
    await vi.advanceTimersByTimeAsync(50);
    transport.emitNotification(FTMS_UUIDS.machineStatus, Uint8Array.of(0x02, 0x02));
    await vi.advanceTimersByTimeAsync(25);
    await start;
    await tick(1);
    expect(ride.status).toBe("paused");
    expect(ride.elapsed).toBe(0);
    expect(transport.commandHistory).toEqual([0x00, 0x05, 0x07]);
  });

  it("acquires control, sets warm-up power, starts, changes intervals, and stops at the finish", async () => {
    const { ride, trainer, transport, tick } = await setup();
    await ride.start(shortWorkout);
    expect(transport.commandHistory).toEqual([0x00, 0x05, 0x07]);
    expect(ride.status).toBe("riding");
    expect(ride.target).toBe(60);
    await tick(2, { instantaneousCadenceRpm: 80 });
    expect(ride.plannedTarget).toBe(120);
    expect(ride.target).toBe(75);
    await tick(2);
    expect(ride.target).toBe(50);
    await tick(2);
    expect(ride.status).toBe("finished");
    expect(trainer.activity.current).toBe("idle");
    expect(transport.commandHistory.at(-1)).toBe(0x08);
    expect(ride.record().completed).toBe(true);
    expect(ride.record().simulator).toBe(true);
    expect(ride.elapsed).toBe(6);
    expect(ride.averagePower).toBeGreaterThan(0);
  });
  it("excludes paused time and keeps the target when resumed", async () => {
    const { ride, tick } = await setup();
    await ride.start(createWorkout("endurance", 30, 100));
    await tick(2);
    await ride.pause();
    await tick(100);
    expect(ride.elapsed).toBe(2);
    await ride.resume();
    await tick(1);
    expect(ride.elapsed).toBe(3);
    expect(ride.target).toBe(53);
    expect(ride.plannedTarget).toBe(60);
  });
  it("prevents duplicate starts and can end while control acquisition is pending", async () => {
    const { ride, transport } = await setup(25);
    const start = ride.start(shortWorkout);
    const duplicate = ride.start(shortWorkout);
    await vi.advanceTimersByTimeAsync(0);
    const stop = ride.finish();
    await vi.advanceTimersByTimeAsync(150);
    await Promise.all([start, duplicate, stop]);
    expect(ride.status).toBe("finished");
    expect(transport.commandHistory).toEqual([0x00, 0x08]);
    expect(ride.elapsed).toBe(0);
  });
  it.each([
    ["target", 0x05, [0x00, 0x08]],
    ["Start", 0x07, [0x00, 0x05, 0x08]],
  ] as const)(
    "cancels a held %s before dispatch when End ride is pressed",
    async (_, opcode, expected) => {
      const { ride, transport, trainer } = await setup(0, [
        { operation: "write", action: "delay", opcode, delayMs: 100 },
      ]);
      const start = ride.start(shortWorkout);
      await vi.advanceTimersByTimeAsync(0);
      expect(ride.status).toBe("starting");
      expect(trainer.control.current).toBe("owned");
      const stop = ride.finish();
      await vi.advanceTimersByTimeAsync(150);
      await Promise.all([start, stop]);
      expect(transport.commandHistory).toEqual(expected);
      expect(ride.status).toBe("finished");
      expect(ride.busy).toBe(false);
      expect(ride.elapsed).toBe(0);
    },
  );

  it("reports uncertain resistance release if End cancels a held Start and Stop times out", async () => {
    const { ride, transport } = await setup(0, [
      { operation: "write", action: "delay", opcode: 0x07, delayMs: 100 },
      {
        operation: "notification",
        characteristic: FTMS_UUIDS.controlPoint,
        action: "drop",
        occurrence: 3,
      },
    ]);
    const start = ride.start(shortWorkout);
    await vi.advanceTimersByTimeAsync(0);
    const stop = ride.finish();
    await vi.advanceTimersByTimeAsync(650);
    await Promise.all([start, stop]);
    expect(transport.commandHistory).toEqual([0x00, 0x05, 0x08]);
    expect(ride.status).toBe("interrupted");
    expect(ride.error).toContain("resistance release was not confirmed");
  });

  it("never requests control again if End loses the pending acquisition", async () => {
    const { ride, transport } = await setup(25);
    const start = ride.start(shortWorkout);
    const stop = ride.finish();
    transport.loseControl();
    await vi.advanceTimersByTimeAsync(100);
    await Promise.all([start, stop]);
    expect(transport.commandHistory).toEqual([0x00]);
    expect(ride.status).toBe("interrupted");
    expect(ride.error).toContain("control was lost");
  });

  it("does not take control after a trainer pause cancels the initial acquisition", async () => {
    const { ride, transport } = await setup(25);
    const start = ride.start(shortWorkout);
    transport.emitNotification(FTMS_UUIDS.machineStatus, Uint8Array.of(0x02, 0x02));
    await vi.advanceTimersByTimeAsync(25);
    await start;
    expect(ride.status).toBe("paused");
    const stop = ride.finish();
    await vi.advanceTimersByTimeAsync(100);
    await stop;
    expect(transport.commandHistory).toEqual([0x00]);
    expect(ride.status).toBe("interrupted");
    expect(ride.error).toContain("resistance release was not confirmed");
  });

  it("lets manual Pause cancel a pending adjustment and applies it on explicit Resume", async () => {
    const { ride, transport, tick } = await setup(0, [
      { operation: "write", action: "delay", opcode: 0x05, occurrence: 2, delayMs: 100 },
    ]);
    await ride.start(shortWorkout);
    await tick(1, { instantaneousCadenceRpm: 80 });
    const adjustment = ride.adjustIntensity(10);
    const pause = ride.pause();
    await vi.advanceTimersByTimeAsync(150);
    await Promise.all([adjustment, pause]);
    expect(transport.commandHistory).toEqual([0x00, 0x05, 0x07, 0x08]);
    expect(ride.status).toBe("paused");
    expect(ride.target).toBe(60);
    await ride.resume();
    expect(ride.target).toBe(50);
    expect(ride.plannedTarget).toBe(66);
    expect(ride.status).toBe("riding");
  });

  it("does not send a late Start after ending during a power command", async () => {
    const { ride, transport } = await setup(25);
    const start = ride.start(shortWorkout);
    await vi.advanceTimersByTimeAsync(25);
    const stop = ride.finish();
    await vi.advanceTimersByTimeAsync(150);
    await Promise.all([start, stop]);
    expect(transport.commandHistory).toEqual([0x00, 0x05, 0x08]);
    expect(ride.status).toBe("finished");
  });
  it("stops after an already-sent Start acknowledgement without resuming the ride clock", async () => {
    const { ride, transport } = await setup(25);
    const start = ride.start(shortWorkout);
    await vi.advanceTimersByTimeAsync(50);
    const stop = ride.finish();
    await vi.advanceTimersByTimeAsync(100);
    await Promise.all([start, stop]);
    expect(transport.commandHistory).toEqual([0x00, 0x05, 0x07, 0x08]);
    expect(ride.status).toBe("finished");
    expect(ride.elapsed).toBe(0);
  });
  it("can end a pending resume without sending another Start", async () => {
    const { ride, transport } = await setup(25);
    const start = ride.start(shortWorkout);
    await vi.advanceTimersByTimeAsync(100);
    await start;
    const pause = ride.pause();
    await vi.advanceTimersByTimeAsync(25);
    await pause;
    const resume = ride.resume();
    const stop = ride.finish();
    await vi.advanceTimersByTimeAsync(100);
    await Promise.all([resume, stop]);
    expect(transport.commandHistory).toEqual([0x00, 0x05, 0x07, 0x08, 0x05, 0x08]);
    expect(ride.status).toBe("finished");
  });
  it("ends a free ride only when requested and adjusts watts", async () => {
    const { ride, tick, trainer } = await setup();
    await ride.start(createWorkout("free", 30, 100));
    await tick(1, { instantaneousCadenceRpm: 80 });
    await ride.adjust(5);
    expect(ride.target).toBe(105);
    for (let i = 0; i < 20; i++) await tick(1);
    expect(ride.status).toBe("riding");
    await ride.finish();
    expect(trainer.activity.current).toBe("idle");
    expect(ride.record()).toMatchObject({ completed: false, openEnded: true });
  });
  it("interrupts on disconnect, clears stale telemetry, and never restarts on reconnect", async () => {
    const { ride, tick, trainer } = await setup();
    await ride.start(shortWorkout);
    await tick(1);
    await trainer.disconnect();
    expect(ride.status).toBe("interrupted");
    expect(ride.telemetry).toBeNull();
    expect(ride.error).toContain("disconnected");
    await trainer.connect();
    await tick(10);
    expect(ride.status).toBe("interrupted");
    expect(ride.elapsed).toBe(1);
  });
  it("pauses after browser suspension without jumping through intervals", async () => {
    const { ride, tick, trainer } = await setup();
    await ride.start(shortWorkout);
    await tick(1);
    await tick(30);
    expect(ride.status).toBe("paused");
    expect(ride.elapsed).toBe(1);
    expect(trainer.activity.current).toBe("paused");
    expect(ride.error).toContain("sleep");
  });
  it("detects elapsed wall time after computer sleep even when browser timers did not run", async () => {
    const trainer = createMockTrainer();
    trainers.push(trainer);
    await trainer.connect();
    const ride = new Ride(trainer, true);
    await ride.start(shortWorkout);
    vi.setSystemTime(Date.now() + 30000);
    await ride.tick();
    expect(ride.status).toBe("paused");
    expect(ride.elapsed).toBe(0);
    expect(ride.error).toContain("sleep");
  });
  it("remembers browser suspension while a target command is pending", async () => {
    const { ride, tick, setClock } = await setup(25);
    const start = ride.start(createWorkout("free", 30, 100));
    await vi.advanceTimersByTimeAsync(100);
    await start;
    const adjustment = ride.adjust(-5);
    setClock(30000);
    await ride.tick();
    expect(ride.elapsed).toBe(0);
    await vi.advanceTimersByTimeAsync(25);
    await adjustment;
    await tick(1);
    expect(ride.status).toBe("paused");
    expect(ride.error).toContain("sleep");
    expect(ride.elapsed).toBe(0);
  });
  it("shows only the last ten seconds of a confirmed 20-second stop", async () => {
    const { ride, tick, trainer } = await setup();
    expect(ride.autoPauseSeconds).toBeNull();
    await ride.start(createWorkout("free", 30, 100));
    await tick(1, stopped);
    expect(ride.autoPauseSeconds).toBeNull();
    for (let second = 1; second <= 9; second++) await tick(1, stopped);
    expect(ride.autoPauseSeconds).toBeNull();
    await tick(1, stopped);
    expect(ride.autoPauseSeconds).toBe(10);
    for (let second = 11; second <= 19; second++) await tick(1, stopped);
    expect(ride.status).toBe("riding");
    expect(ride.autoPauseSeconds).toBe(1);
    await tick(0.75, stopped);
    expect(ride.status).toBe("riding");
    expect(ride.autoPauseSeconds).toBe(1);
    await tick(0.25, stopped);
    expect(ride.status).toBe("paused");
    expect(trainer.activity.current).toBe("paused");
    expect(ride.autoPauseSeconds).toBeNull();
    expect(ride.error).toContain("20 seconds");
    const elapsed = ride.elapsed;
    await tick(1, { instantaneousCadenceRpm: 80 });
    expect(ride.status).toBe("paused");
    expect(ride.elapsed).toBe(elapsed);
    await ride.resume();
    expect(ride.autoPauseSeconds).toBeNull();
    await tick(1, stopped);
    expect(ride.autoPauseSeconds).toBeNull();
    for (let second = 1; second <= 5; second++) await tick(1, stopped);
    await tick(1, { instantaneousCadenceRpm: 80 });
    expect(ride.status).toBe("riding");
    expect(ride.autoPauseSeconds).toBeNull();
    expect(ride.elapsed).toBe(elapsed + 7);
  });
  it("cancels at the cadence threshold and starts a new full countdown after stopping again", async () => {
    const { ride, tick } = await setup();
    await ride.start(createWorkout("free", 30, 100));
    await tick(1, { ...stopped, instantaneousCadenceRpm: 19.5 });
    for (let second = 1; second <= 9; second++) await tick(1, stopped);
    expect(ride.autoPauseSeconds).toBeNull();
    await tick(1, stopped);
    expect(ride.autoPauseSeconds).toBe(10);
    for (let second = 11; second <= 19; second++) await tick(1, stopped);
    expect(ride.autoPauseSeconds).toBe(1);
    await tick(1, { ...stopped, instantaneousCadenceRpm: 20 });
    expect(ride.autoPauseSeconds).toBeNull();
    expect(ride.status).toBe("riding");
    await tick(1, stopped);
    expect(ride.autoPauseSeconds).toBeNull();
    await ride.pause();
    expect(ride.autoPauseSeconds).toBeNull();
    await ride.finish();
    expect(ride.autoPauseSeconds).toBeNull();
  });
  it("does not interpret missing cadence or zero power as stopped pedaling", async () => {
    const { ride, tick } = await setup();
    await ride.start(createWorkout("free", 30, 100));
    await tick(1, stopped);
    expect(ride.autoPauseSeconds).toBeNull();
    for (let second = 1; second <= 25; second++)
      await tick(1, { instantaneousCadenceRpm: undefined, instantaneousPowerWatts: 0 });
    expect(ride.autoPauseSeconds).toBeNull();
    expect(ride.status).toBe("riding");
    await tick(1, stopped);
    expect(ride.autoPauseSeconds).toBeNull();
  });
  it("waits for a pending command without a negative countdown, then pauses once", async () => {
    const { ride, tick, setClock, trainer, transport } = await setup(25);
    const start = ride.start(createWorkout("free", 30, 100));
    await vi.advanceTimersByTimeAsync(100);
    await start;
    for (let second = 1; second <= 20; second++) await tick(1, stopped);
    const pause = vi.spyOn(trainer, "pause");
    const adjustment = ride.adjust(-60);
    setClock(21000);
    transport.emitNotification(FTMS_UUIDS.indoorBikeData, Uint8Array.of(0x45, 0, 0, 0, 0, 0));
    await ride.tick();
    expect(ride.status).toBe("riding");
    expect(ride.autoPauseSeconds).toBe(0);
    expect(pause).not.toHaveBeenCalled();
    setClock(22000);
    await ride.tick();
    expect(ride.autoPauseSeconds).toBe(0);
    await vi.advanceTimersByTimeAsync(25);
    await adjustment;
    await tick(1, stopped);
    expect(ride.status).toBe("paused");
    expect(pause).toHaveBeenCalledTimes(1);
    expect(ride.autoPauseSeconds).toBeNull();
  });
  it("does not start a stop timer when cadence reads zero against sustained 105 W", async () => {
    const { ride, tick } = await setup();
    await ride.start(createWorkout("free", 30, 105));
    for (let second = 1; second <= 27; second++) {
      await tick(1, { instantaneousCadenceRpm: 0, instantaneousPowerWatts: 105 });
      expect(ride.autoPauseSeconds).toBeNull();
    }
    expect(ride.status).toBe("riding");
    expect(ride.averagePower).toBe(105);
    expect(ride.target).toBe(50); // ERG protection still acts on low cadence.
  });
  it("requires new cadence to confirm a stop and clears the warning on returning power", async () => {
    const { ride, tick, setClock, transport } = await setup();
    await ride.start(createWorkout("free", 30, 105));
    for (let second = 1; second <= 20; second++) await tick(1, stopped);
    expect(ride.autoPauseSeconds).toBe(1);
    setClock(21000);
    await ride.tick();
    expect(ride.autoPauseSeconds).toBe(1);
    setClock(22000);
    transport.emitNotification(FTMS_UUIDS.indoorBikeData, Uint8Array.of(0x41, 0, 105, 0));
    await ride.tick();
    expect(ride.autoPauseSeconds).toBeNull();
    expect(ride.status).toBe("riding");
  });
  it("combines split power and cadence without reusing cadence to raise ERG", async () => {
    const { ride, trainer, setClock, transport } = await setup();
    await ride.start(createWorkout("free", 30, 180));
    const send = (...bytes: number[]): void =>
      transport.emitNotification(FTMS_UUIDS.indoorBikeData, Uint8Array.of(...bytes));
    setClock(300);
    send(0x41, 0, 105, 0);
    setClock(1000);
    send(0x05, 0, 168, 0);
    await ride.tick();
    expect(ride.samples.at(-1)).toMatchObject({ watts: 105, cadence: 84 });
    expect(ride.target).toBe(120);
    setClock(2000);
    send(0x41, 0, 110, 0);
    await ride.tick();
    expect(ride.samples.at(-1)).toMatchObject({ watts: 110, cadence: 84 });
    expect(trainer.telemetry.current?.instantaneousCadenceRpm).toBeUndefined();
    expect(ride.target).toBe(120);
    setClock(3600);
    send(0x00, 0, 100, 0);
    await ride.tick();
    expect(ride.samples.at(-1)).toMatchObject({ watts: 110, cadence: null, speed: 1 });
    setClock(4600);
    send(0x05, 0, 170, 0);
    await ride.tick();
    expect(ride.samples.at(-1)).toMatchObject({ watts: null, cadence: 85, speed: 1 });
    expect(ride.measuredSeconds).toBeCloseTo(3.6);
    await ride.pause();
    await ride.resume();
    expect(ride.telemetry?.instantaneousCadenceRpm).toBeUndefined();
  });
  it("cannot ramp from a power packet that arrived just after a zero cadence packet", async () => {
    const { ride, setClock, transport } = await setup();
    await ride.start(createWorkout("free", 30, 180));
    setClock(900);
    transport.emitNotification(FTMS_UUIDS.indoorBikeData, Uint8Array.of(0x05, 0, 0, 0));
    setClock(1000);
    transport.emitNotification(FTMS_UUIDS.indoorBikeData, Uint8Array.of(0x41, 0, 105, 0));
    await ride.tick();
    expect(ride.telemetry?.instantaneousCadenceRpm).toBe(0);
    expect(ride.target).toBe(100);
    expect(ride.ergGuidance).toContain("low cadence");
  });
  it.each(["cadence-first", "power-first", "combined"])(
    "builds and eases ERG for %s updates",
    async (order) => {
      const { ride, transport, setClock, trainer } = await setup();
      const writes = vi.spyOn(trainer, "setTargetPower");
      await ride.start(createWorkout("free", 30, 180));
      for (let second = 1; second <= 12; second++) {
        const rpm = second <= 6 ? 85 : 30;
        const cadence = [5, 0, 2 * rpm, 0],
          power = [65, 0, 100, 0];
        const messages =
          order === "combined"
            ? [[69, 0, 2 * rpm, 0, 100, 0]]
            : order === "cadence-first"
              ? [cadence, power]
              : [power, cadence];
        messages.forEach((packet, i) => {
          setClock(second * 1000 - 20 + i * 20);
          transport.emitNotification(FTMS_UUIDS.indoorBikeData, Uint8Array.from(packet));
        });
        setClock(second * 1000);
        await ride.tick();
        if (second === 6) expect(ride.target).toBe(180);
      }
      expect(writes.mock.calls.flat()).toEqual([100, 120, 140, 160, 180, 50]);
      expect(ride.ergGuidance).toContain("eased");
    },
  );
  it("requires a new selected sensor reading and fresh trainer traffic after resume", async () => {
    const { trainer, transport } = await setup();
    let time = 0,
      at = 0;
    const ride = new Ride(
      trainer,
      true,
      () => time,
      (p) => ({ ...p, instantaneousCadenceRpm: 84, cadenceAt: at }),
    );
    await ride.start(createWorkout("free", 30, 180));
    const bike = async (ms: number): Promise<void> => {
      time = ms;
      transport.emitNotification(FTMS_UUIDS.indoorBikeData, Uint8Array.of(69, 0, 0, 0, 150, 0));
      await ride.tick();
    };
    at = 900;
    await bike(1000);
    await bike(2000);
    expect(ride.target).toBe(120);
    await bike(4000);
    expect(ride.target).toBe(120);
    expect(ride.ergGuidance).toContain("check cadence");
    at = 4100;
    await ride.pause();
    time = 4200;
    await ride.resume();
    await bike(5200);
    expect(ride.target).toBe(50);
    at = 6000;
    await bike(6200);
    expect(ride.target).toBe(75);
    ride.dispose();
  });
  it("requires three seconds from the same cadence sensor and resets on a dropout", async () => {
    const { trainer, transport } = await setup();
    let time = 0;
    let sensorName = "one";
    const none = { source: "none" as const, simulator: null, sensorName: null };
    const ride = new Ride(
      trainer,
      true,
      () => time,
      (p) => ({ ...p, instantaneousCadenceRpm: 25, cadenceAt: time }),
      () => ({
        cadence: { source: "external", sensorName, simulator: true },
        power: none,
        heartRate: none,
      }),
    );
    await ride.start(createWorkout("free", 30, 100));
    const sample = async (ms: number): Promise<void> => {
      time = ms;
      transport.emitNotification(FTMS_UUIDS.indoorBikeData, Uint8Array.of(65, 0, 100, 0));
      await ride.tick();
    };
    await sample(1000);
    await sample(3000);
    sensorName = "two";
    await sample(4000);
    await sample(5000);
    await sample(8000);
    await sample(10000);
    expect(ride.target).toBe(100);
    await sample(11000);
    expect(ride.target).toBe(50);
    ride.dispose();
  });
  it("requires both a fresh trainer notification and a new external power reading after resume", async () => {
    const { trainer, transport } = await setup();
    let time = 0;
    let at = 0;
    const ride = new Ride(
      trainer,
      true,
      () => time,
      (p) => ({ ...p, instantaneousPowerWatts: 110, powerAt: at }),
    );
    await ride.start(createWorkout("free", 30, 180));
    const send = (): void =>
      transport.emitNotification(FTMS_UUIDS.indoorBikeData, Uint8Array.of(65, 0, 110, 0));
    at = time = 1000;
    send();
    await ride.tick();
    await ride.pause();
    send();
    await ride.resume();
    at = time = 2000;
    await ride.tick();
    expect(ride.target).toBe(50);
    time = 3000;
    send();
    await ride.tick();
    expect(ride.target).toBe(75);
    time = 4000;
    send();
    await ride.tick();
    expect(ride.target).toBe(75);
    ride.dispose();
  });
  it("expires power without treating a quiet trainer as stopped, then resumes readings", async () => {
    const { ride, tick, setClock } = await setup();
    await ride.start(createWorkout("free", 30, 105));
    await tick(1, { instantaneousPowerWatts: 105, instantaneousCadenceRpm: 85 });
    setClock(3500);
    await ride.tick();
    expect(ride.telemetry?.instantaneousPowerWatts).toBe(105);
    setClock(4000);
    await ride.tick();
    expect(ride.samples.at(-1)?.watts).toBeNull();
    expect(ride.autoPauseSeconds).toBeNull();
    await tick(1, { instantaneousPowerWatts: 106, instantaneousCadenceRpm: 85 });
    expect(ride.samples.at(-1)?.watts).toBe(106);
    expect(ride.status).toBe("riding");
  });
  it("pauses when telemetry becomes stale", async () => {
    const { ride, tick, setClock } = await setup();
    await ride.start(createWorkout("free", 30, 100));
    await tick(1);
    for (let second = 2; second <= 8; second++) {
      setClock(second * 1000);
      await ride.tick();
    }
    expect(ride.status).toBe("paused");
    expect(ride.telemetry).toBeNull();
    expect(ride.error).toContain("No fresh trainer data");
  });
  it("stops and interrupts if an interval command is rejected", async () => {
    const { ride, tick, trainer } = await setup();
    await ride.start(shortWorkout);
    vi.spyOn(trainer, "setTargetPower").mockRejectedValueOnce(new Error("Power command rejected"));
    await tick(2, { instantaneousCadenceRpm: 80 });
    expect(ride.status).toBe("interrupted");
    expect(ride.error).toContain("Power command rejected");
    expect(trainer.activity.current).toBe("idle");
    expect(ride.target).toBe(60);
  });
  it("adjusts by at least one supported increment and reports only acknowledged targets", async () => {
    const { ride, trainer, tick } = await setup();
    const capabilities = trainer.capabilities.current;
    if (!capabilities) throw new Error("Missing trainer capabilities.");
    capabilities.powerRange = { minimum: 25, maximum: 248, increment: 10 };
    await ride.start(createWorkout("free", 30, 100));
    expect(ride.target).toBe(95);
    await tick(1, { instantaneousCadenceRpm: 80 });
    expect(ride.target).toBe(105);
    await tick(1);
    await ride.adjust(5);
    expect(ride.target).toBe(115);
    await ride.adjust(-5);
    expect(ride.target).toBe(105);
    await ride.adjust(1000);
    for (let i = 0; i < 7; i++) await tick(1);
    expect(ride.target).toBe(245);
    vi.spyOn(trainer, "setTargetPower").mockRejectedValueOnce(new Error("Power command rejected"));
    await ride.adjust(-5);
    expect(ride.target).toBe(245);
    expect(ride.status).toBe("interrupted");
  });
  it("integrates measured power and speed and excludes paused and missing data", async () => {
    const { ride, tick } = await setup();
    await ride.start(createWorkout("free", 30, 100));
    await tick(2, { instantaneousPowerWatts: 100, instantaneousSpeedKph: 36 });
    await tick(2, { instantaneousPowerWatts: 200, instantaneousSpeedKph: 18 });
    await ride.pause();
    await tick(60, { instantaneousPowerWatts: 900, instantaneousSpeedKph: 90 });
    await ride.resume();
    await tick(1, { instantaneousPowerWatts: undefined, instantaneousSpeedKph: undefined });
    expect(ride.elapsed).toBe(5);
    expect(ride.workKj).toBeCloseTo(0.6);
    expect(ride.averagePower).toBe(150);
    expect(ride.distanceKm).toBeCloseTo(0.03);
    expect(ride.samples.at(-1)?.watts).toBeNull();
  });
  it("preserves a disconnect interruption even if Stop resolves afterwards", async () => {
    const { ride, trainer } = await setup();
    await ride.start(shortWorkout);
    const stop = trainer.stop.bind(trainer);
    vi.spyOn(trainer, "stop").mockImplementationOnce(async () => {
      const response = await stop();
      await trainer.disconnect();
      return response;
    });
    await ride.finish();
    expect(ride.status).toBe("interrupted");
    expect(ride.error).toContain("disconnected");
  });
  it("preserves a disconnect explanation even if Pause resolves afterwards", async () => {
    const { ride, trainer } = await setup();
    await ride.start(shortWorkout);
    const pause = trainer.pause.bind(trainer);
    vi.spyOn(trainer, "pause").mockImplementationOnce(async () => {
      const response = await pause();
      await trainer.disconnect();
      return response;
    });
    await ride.pause();
    expect(ride.status).toBe("interrupted");
    expect(ride.error).toContain("disconnected");
  });
  it("reports an unconfirmed stop instead of claiming resistance was released", async () => {
    const { ride, trainer } = await setup();
    await ride.start(shortWorkout);
    vi.spyOn(trainer, "stop").mockRejectedValueOnce(new Error("Timed out"));
    await ride.finish();
    expect(ride.status).toBe("interrupted");
    expect(ride.error).toContain("resistance release was not confirmed");
    expect(ride.record().completed).toBe(false);
  });
  it("does not start unsupported trainers", async () => {
    const trainer = createMockTrainer();
    trainers.push(trainer);
    await trainer.connect();
    const capabilities = trainer.capabilities.current;
    if (!capabilities) throw new Error("Missing trainer capabilities.");
    capabilities.supportsPowerTarget = false;
    const ride = new Ride(trainer, true);
    await ride.start(shortWorkout);
    expect(ride.status).toBe("ready");
    expect(ride.error).toContain("does not support ERG");
  });
});

it.each(["resistance", "terrain"] as const)(
  "restores %s even without a usable ERG grid",
  async (controlMode) => {
    const { ride, trainer } = await setup();
    Object.assign(trainer.capabilities.current ?? {}, {
      powerRange: { minimum: 601, maximum: 900, increment: 1 },
    });
    ride.restore(shortWorkout, checkpoint({ controlMode }));
    expect(ride.status).toBe("paused");
    expect(ride.target).toBe(0);
  },
);

describe("ERG transitions", () => {
  it("writes a single target per fixed step through the first seven minutes of Mountain climb", async () => {
    const { ride, trainer, tick } = await setup();
    const power = vi.spyOn(trainer, "setTargetPower");
    await ride.start(createWorkout("mountain", 20, 100));
    for (let seconds = 1; seconds < 420; seconds++) await tick(1, { instantaneousCadenceRpm: 84 });
    expect(ride.elapsed).toBe(419);
    expect(ride.target).toBe(100);
    expect(power.mock.calls.flat()).toEqual([50, 60, 70, 80, 90, 100]);
  });

  it("holds a one-minute Spice sprint and sends recovery at the exact boundary", async () => {
    const { ride, trainer, tick } = await setup();
    const plan = spiceWorkout(createWorkout("intervals", 20, 100), "intervals", 42, "hot");
    const index = plan.steps.findIndex((s) => s.name.startsWith("Sprint"));
    const sprint = plan.steps[index];
    const recovery = plan.steps[index + 1];
    if (!sprint || !recovery) throw new Error("Missing sprint");
    const power = vi.spyOn(trainer, "setTargetPower");
    await ride.start(plan);
    const start = plan.steps.slice(0, index).reduce((sum, s) => sum + s.seconds, 0);
    const active = { instantaneousCadenceRpm: 84 };
    for (let second = 0; second < start; second++) await tick(1, active);
    expect(ride.plannedTarget).toBe(sprint.watts);
    for (let second = 0; second < 5; second++) await tick(1, active);
    expect(ride.target).toBe(sprint.watts);
    power.mockClear();
    for (let second = 5; second < 60; second++) await tick(1, active);
    expect(power.mock.calls.flat()).toEqual([recovery.watts]);
    expect(ride.plannedTarget).toBe(recovery.watts);
  });

  it("ramps a skipped warm-up from confirmed power and never spends paused time", async () => {
    const { ride, trainer, tick } = await setup();
    const power = vi.spyOn(trainer, "setTargetPower");
    await ride.start(createWorkout("endurance", 15, 150));
    await ride.skipInterval();
    expect(ride.plannedTarget).toBe(150);
    expect(ride.ergGuidance).toContain("waiting");
    expect(ride.target).toBe(90);
    for (const expected of [105, 120, 135, 150]) {
      await tick(1, { instantaneousCadenceRpm: 80 });
      expect(ride.target).toBe(expected);
    }
    expect(ride.ergGuidance).toBe("");
    await ride.pause();
    await tick(60);
    await ride.resume();
    expect(ride.target).toBe(50);
    expect(ride.ergGuidance).toContain("pedal");
    for (let i = 0; i < 4; i++) await tick(1, { instantaneousCadenceRpm: 80 });
    expect(power.mock.calls.flat()).toEqual([90, 105, 120, 135, 150, 50, 75, 100, 125, 150]);
  });

  it("never increases on zero or missing cadence, eases sustained slow steps, and recovers", async () => {
    const { ride, trainer, tick } = await setup();
    const power = vi.spyOn(trainer, "setTargetPower");
    await ride.start(createWorkout("free", 15, 180));
    expect(ride.target).toBe(100);
    await tick(1, { instantaneousCadenceRpm: 0 });
    expect(ride.ergGuidance).toContain("low cadence");
    await tick(1, { instantaneousCadenceRpm: 35 });
    await tick(1, { instantaneousCadenceRpm: 35 });
    expect(ride.target).toBe(100);
    await tick(1, { instantaneousCadenceRpm: 35 });
    expect(ride.target).toBe(50);
    expect(ride.ergGuidance).toContain("eased");
    expect(ride.autoPauseSeconds).toBeNull();
    await tick(1, { instantaneousCadenceRpm: undefined, instantaneousPowerWatts: 90 });
    expect(ride.ergGuidance).toContain("check cadence");
    expect(power.mock.calls.flat()).toEqual([100, 50]);
    await tick(1, { instantaneousCadenceRpm: 80 });
    expect(ride.target).toBe(75);
    expect(ride.ergGuidance).toContain("180 W");
    await ride.finish();
    await tick(2);
    expect(power.mock.calls.flat()).toEqual([100, 50, 75]);
    expect(ride.ergGuidance).toBe("");
  });

  it("allows fresh pedaling power when no cadence was ever seen, once per packet", async () => {
    const { ride, tick, setClock } = await setup();
    await ride.start(createWorkout("free", 15, 200));
    await tick(1, { instantaneousCadenceRpm: undefined, instantaneousPowerWatts: 0 });
    expect(ride.target).toBe(100);
    await tick(1, { instantaneousCadenceRpm: undefined, instantaneousPowerWatts: 100 });
    expect(ride.target).toBe(125);
    setClock(4000);
    await ride.tick();
    expect(ride.target).toBe(125);
    setClock(8000);
    await ride.tick();
    expect(ride.status).toBe("paused");
    expect(ride.target).toBe(125);
  });

  it("sends reductions without a cooldown, even in a ramp or with stale readings", async () => {
    const { ride, tick } = await setup();
    await ride.start(createWorkout("free", 15, 160));
    await tick(1, { instantaneousCadenceRpm: 85 });
    expect(ride.target).toBe(115);
    await ride.adjustIntensity(-50);
    expect(ride.target).toBe(80);
    await tick(1, { instantaneousCadenceRpm: 0 });
    await ride.adjust(-10);
    expect(ride.target).toBe(70);
    expect(ride.ergGuidance).toBe("");
  });

  it("remembers cadence across reloads and never substitutes power for an interrupted signal", async () => {
    const { ride, tick } = await setup();
    const plan = createWorkout("free", 15, 160);
    ride.restore(plan, checkpoint({ name: plan.name }));
    await ride.resume();
    await tick(1, { instantaneousCadenceRpm: undefined, instantaneousPowerWatts: 120 });
    expect(ride.target).toBe(50);
    expect(ride.ergGuidance).toContain("check cadence");
    await tick(1, { instantaneousCadenceRpm: 80 });
    expect(ride.target).toBe(75);
  });

  it("cancels the next ramp write if Stop arrives before acknowledgement", async () => {
    const { ride, transport, setClock, trainer } = await setup(25);
    const start = ride.start(createWorkout("free", 15, 200));
    await vi.advanceTimersByTimeAsync(100);
    await start;
    setClock(1000);
    await vi.advanceTimersByTimeAsync(500);
    if (!trainer.telemetry.current) throw new Error("Missing trainer data");
    trainer.telemetry.current.instantaneousCadenceRpm = 80;
    const step = ride.tick();
    expect(ride.busy).toBe(true);
    const stop = ride.finish();
    await vi.advanceTimersByTimeAsync(100);
    await Promise.all([step, stop]);
    setClock(3000);
    await ride.tick();
    expect(transport.commandHistory).toEqual([0, 5, 7, 5, 8]);
    expect(ride.target).toBe(100);
    expect(ride.status).toBe("finished");
  });

  it.each([85, 150])(
    "refuses ERG when the minimum of %i W exceeds the easing limit",
    async (minimum) => {
      const { ride, trainer, transport } = await setup();
      const caps = trainer.capabilities.current;
      if (!caps) throw new Error("No capabilities");
      caps.powerRange = { minimum, maximum: 400, increment: 5 };
      await ride.start(shortWorkout);
      expect(ride.status).toBe("ready");
      expect(transport.commandHistory).toEqual([]);
      ride.restore(shortWorkout, checkpoint());
      await ride.resume();
      expect(ride.status).toBe("paused");
      expect(transport.commandHistory).toEqual([]);
    },
  );

  it("honors a coarse grid without rounding up past the easing limit", async () => {
    const { ride, trainer, tick } = await setup();
    const caps = trainer.capabilities.current;
    if (!caps) throw new Error("No capabilities");
    caps.powerRange = { minimum: 25, maximum: 180, increment: 30 };
    const power = vi.spyOn(trainer, "setTargetPower");
    await ride.start(createWorkout("free", 15, 180));
    await tick(1, { instantaneousCadenceRpm: 75 });
    await ride.pause();
    await ride.resume();
    for (let i = 0; i < 4; i++) await tick(1, { instantaneousCadenceRpm: 75 });
    expect(power.mock.calls.flat()).toEqual([85, 115, 25, 55, 85, 115, 145]);
  });
});

describe("Self-paced FTP protocol", () => {
  it("refuses automatic control before sending any trainer command", async () => {
    const { ride, transport } = await setup();
    for (const controlMode of ["erg", "terrain"] as const) {
      await ride.start(createSession("ftp-test"), { controlMode });
      expect(ride.status).toBe("ready");
      expect(ride.error).toContain("resistance");
      expect(transport.commandHistory).toEqual([]);
    }
  });
  it.each([
    [1, false],
    [1800, true],
    [2699, true],
    [3000, true],
    [3900, false],
  ] as const)(
    "identifies a test pause at %s seconds on resume and recovery",
    async (seconds, invalid) => {
      const { ride, trainer, transport, tick } = await setup();
      const test = createSession("ftp-test");
      await ride.start(test, { controlMode: "resistance" });
      await tick(1);
      expect(ride.status).toBe("riding");
      const commands = [...transport.commandHistory];
      await ride.skipInterval();
      ride.extendInterval();
      ride.extendRide();
      expect(ride.workoutElapsed).toBe(1);
      expect(ride.workout).toBe(test);
      expect(ride.record().testInterrupted).toBeUndefined();
      expect(transport.commandHistory).toEqual(commands);
      ride.elapsed = ride.workoutElapsed = seconds;
      await ride.pause();
      const saved = ride.record();
      await ride.resume();
      expect(Boolean(ride.record().testInterrupted)).toBe(invalid);
      ride.dispose();
      const restored = new Ride(trainer, true);
      expect(() => restored.restore(test, { ...saved, controlMode: "erg" })).toThrow(/resistance/);
      restored.restore(test, saved);
      expect(Boolean(restored.record().testInterrupted)).toBe(invalid);
      restored.dispose();
    },
  );
  it("excludes stale, future or invalid external power in a test", async () => {
    const { trainer, ride } = await setup();
    ride.dispose();
    let age = 0;
    const current = new Ride(
      trainer,
      true,
      () => 5000,
      (packet) => ({ ...packet, powerAt: 5000 - age, instantaneousPowerWatts: 180 }),
    );
    await current.start(createSession("ftp-test"), { controlMode: "resistance" });
    await vi.advanceTimersByTimeAsync(300);
    expect(current.telemetry?.instantaneousPowerWatts).toBe(180);
    for (age of [2501, -1, NaN]) expect(current.telemetry?.instantaneousPowerWatts).toBeUndefined();
    current.dispose();
  });
});

it("keeps the test plan on a lost connection and retains the initial FTP through restoration", async () => {
  const { ride, tick, trainer } = await setup();
  const test = createSession("ftp-test");
  await ride.start(test, { controlMode: "resistance", ftpAtStart: 175 });
  await tick(1);
  await trainer.disconnect();
  const lost = ride.record();
  expect(ride.status).toBe("interrupted");
  expect(lost.plan).toEqual(test);
  expect(lost.ftpAtStart).toBe(175);
  const fresh = await setup();
  fresh.ride.restore(test, lost);
  expect(fresh.ride.record().ftpAtStart).toBe(175);
});
