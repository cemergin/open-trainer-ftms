import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createLabConnection,
  LabReplay,
  parseLabTrace,
  readLabTraceFile,
} from "../src/services/lab-trace";
const trace = (events: object[]): string =>
  JSON.stringify({ version: 1, truncated: false, events });
const connect = { kind: "connect", atMs: 0, session: 1 };
const disconnect = { kind: "disconnect", atMs: 2, session: 1 };
const write = (bytes: number[], characteristic = 0x2ad9): object => ({
  kind: "write",
  atMs: 1,
  session: 1,
  characteristic,
  bytes,
});
afterEach(() => vi.useRealTimers());

describe("Lab offline session tools", () => {
  it("can step readings independently, interrupt a sequence and follow targets again", () => {
    vi.useFakeTimers();
    const { scenarios: sim } = createLabConnection(true, "sint16", "none");
    if (!sim) throw new Error("Expected simulator");
    sim.apply("workout", 0, 0);
    for (const powerWatts of [80, 90, 100, 180, 60]) {
      expect(sim.status).toContain("Workout");
      expect(sim.sample()).toEqual({ powerWatts });
      vi.advanceTimersByTime(5000);
    }
    expect(sim.sample()).toEqual({});
    expect(sim.status).toContain("Following");
    sim.apply("up", 1795, 84);
    expect(sim.sample().powerWatts).toBe(1800);
    sim.apply("workout", 0, 0);
    sim.apply("down", 0, 0);
    sim.apply("slow", 0, 84);
    sim.apply("fast", 0, 84);
    vi.advanceTimersByTime(6000);
    expect(sim.sample()).toEqual({ powerWatts: 70, cadenceRpm: 84 });
    sim.apply("cadence", 0, 0);
    sim.apply("down", 0, 0);
    expect(sim.sample()).toEqual({ powerWatts: 60, cadenceRpm: 0 });
    sim.apply("gap", 0, 0);
    expect(sim.status).toContain("muted");
    sim.apply("sprint", 0, 0);
    expect(sim.status).toContain("180 W");
    sim.apply("recover", 0, 0);
    expect(sim.sample().powerWatts).toBe(60);
    sim.apply("coast", 0, 0);
    sim.apply("down", 0, 0);
    expect(sim.sample()).toEqual({ powerWatts: 0, cadenceRpm: 0 });
    sim.apply("reset", 0, 0);
    expect(sim.sample()).toEqual({});
  });
  it("isolates simulated readings from hardware and captures them for offline replay", async () => {
    vi.useFakeTimers();
    expect(createLabConnection(false, "sint16", "none").scenarios).toBeUndefined();
    const { scenarios, trainer, recording } = createLabConnection(true, "sint16", "none");
    await trainer.connect();
    await trainer.acquireControl();
    await trainer.setTargetPower(80);
    await trainer.start();
    const readings: number[] = [];
    trainer.telemetry.subscribe((value) => {
      if (value?.instantaneousPowerWatts !== undefined)
        readings.push(value.instantaneousPowerWatts);
    });
    scenarios?.apply("steady", 0, 0);
    await vi.advanceTimersByTimeAsync(250);
    expect(trainer.telemetry.current).toMatchObject({
      instantaneousPowerWatts: 105,
      instantaneousCadenceRpm: 85,
    });
    scenarios?.apply("gap", 105, 85);
    await trainer.setTargetPower(90);
    await vi.advanceTimersByTimeAsync(5750);
    expect(readings).toEqual([105]);
    await vi.advanceTimersByTimeAsync(250);
    expect(readings).toEqual([105, 105]);
    scenarios?.reset();
    await vi.advanceTimersByTimeAsync(2000);
    expect(readings.at(-1)).toBe(90);
    await trainer.stop();
    await trainer.disconnect();
    expect(recording.trace.events.filter((event) => event.kind === "write")).toHaveLength(5);
    const replay = new LabReplay(parseLabTrace(JSON.stringify(recording.trace)));
    const replayed: number[] = [];
    replay.trainer.telemetry.subscribe((value) => {
      if (value?.instantaneousPowerWatts !== undefined)
        replayed.push(value.instantaneousPowerWatts);
    });
    const play = replay.play(vi.fn());
    await vi.runAllTimersAsync();
    await play;
    expect(replayed).toEqual(readings);
  });
  it("records and automatically replays the full Lab command surface", async () => {
    vi.useFakeTimers();
    const session = createLabConnection(true, "sint16", "none");
    const trainer = session.trainer;
    await trainer.connect();
    await trainer.acquireControl();
    await trainer.setTargetPower(80);
    await trainer.setTargetCadence(85.5);
    await trainer.setResistanceLevel(5);
    await trainer.setSimulation({ gradePercent: -2 });
    await trainer.start();
    await trainer.pause();
    await trainer.spinDown("start");
    await trainer.spinDown("ignore");
    await trainer.stop();
    await trainer.reset();
    await trainer.disconnect();
    const replay = new LabReplay(parseLabTrace(JSON.stringify(session.recording.trace)));
    const errors = vi.fn();
    const playback = replay.play(errors);
    await vi.runAllTimersAsync();
    await playback;
    expect(replay.remainingEvents).toBe(0);
    expect(replay.trainer.connection.current).toBe("disconnected");
    expect(errors).not.toHaveBeenCalled();
  });
  it("replays rejected commands and legacy resistance", async () => {
    vi.useFakeTimers();
    const session = createLabConnection(true, "uint8", "none");
    await session.trainer.connect();
    await expect(session.trainer.start()).rejects.toThrow();
    await session.trainer.acquireControl();
    await session.trainer.setResistanceLevel(5);
    await session.trainer.disconnect();
    const replay = new LabReplay(session.recording.trace);
    const rejected = vi.fn();
    const playback = replay.play(rejected);
    await vi.runAllTimersAsync();
    await playback;
    expect(rejected).toHaveBeenCalledOnce();
    expect(replay.remainingEvents).toBe(0);
  });
  it("applies each fault selector and bounds import", async () => {
    vi.useFakeTimers();
    for (const fault of [
      "delay-response",
      "drop-response",
      "reject-power",
      "disconnect-power",
    ] as const) {
      const session = createLabConnection(true, "sint16", fault);
      await session.trainer.connect();
      const control = session.trainer.acquireControl().catch(() => undefined);
      await vi.advanceTimersByTimeAsync(4000);
      await control;
      if (fault === "reject-power" || fault === "disconnect-power")
        await expect(session.trainer.setTargetPower(80)).rejects.toThrow();
      await session.trainer.disconnect();
    }
    expect(() => parseLabTrace(" ".repeat(4_000_001))).toThrow("4 MB");
    await expect(readLabTraceFile({ size: 4_000_001 } as File)).rejects.toThrow("4 MB");
    await expect(
      readLabTraceFile({ size: 1, text: async () => trace([connect, disconnect]) } as File),
    ).resolves.toMatchObject({ version: 1 });
  });
  it("validates commands before replay", () => {
    for (const bytes of [[0, 1], [4], [8, 3], [0x13, 3], [0x40]])
      expect(() => parseLabTrace(trace([connect, write(bytes), disconnect]))).toThrow();
    expect(() => parseLabTrace(trace([connect, write([0], 1), disconnect]))).toThrow(
      "control-point",
    );
    expect(() => parseLabTrace(trace([]))).toThrow("no connection");
    expect(() =>
      parseLabTrace(JSON.stringify({ version: 1, truncated: true, events: [] })),
    ).toThrow("incomplete");
    for (const bytes of [
      [0],
      [1],
      [4, 50],
      [4, 50, 0],
      [5, 80, 0],
      [7],
      [8, 1],
      [8, 2],
      [0x11, 0, 0, 0, 0, 40, 51],
      [0x13, 1],
      [0x13, 2],
      [0x14, 170, 0],
    ])
      expect(parseLabTrace(trace([connect, write(bytes), disconnect])).events).toHaveLength(3);
  });
  it("rejects an active recording until the connection has actually disconnected", async () => {
    vi.useFakeTimers();
    const session = createLabConnection(true, "sint16", "none");
    await session.trainer.connect();
    await session.trainer.acquireControl();
    const activeTrace = session.recording.trace;
    expect(activeTrace.truncated).toBe(false);
    expect(() => parseLabTrace(JSON.stringify(activeTrace))).toThrow("incomplete");
    expect(() => new LabReplay(activeTrace)).toThrow("incomplete");
    await session.trainer.disconnect();
    expect(parseLabTrace(JSON.stringify(session.recording.trace)).events.at(-1)?.kind).toBe(
      "disconnect",
    );
  });
  it("does not mistake a disconnect request for a completed recording", () => {
    expect(() =>
      parseLabTrace(trace([connect, { kind: "disconnect-request", atMs: 1, session: 1 }])),
    ).toThrow("incomplete");
  });
  it("stops playback and releases pending commands", async () => {
    vi.useFakeTimers();
    const session = createLabConnection(true, "sint16", "none");
    await session.trainer.connect();
    await session.trainer.acquireControl();
    await session.trainer.start();
    await session.trainer.disconnect();
    const replay = new LabReplay(session.recording.trace);
    const playback = replay.play(() => undefined);
    await Promise.resolve();
    replay.stop();
    await vi.runAllTimersAsync();
    await playback;
    expect(replay.trainer.connection.current).toBe("disconnected");
    expect(replay.remainingEvents).toBeGreaterThan(0);
  });
});
