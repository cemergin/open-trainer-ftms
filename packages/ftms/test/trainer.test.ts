import { describe, expect, it, vi, type MockInstance } from "vitest";
import {
  FTMS_ERROR_CODE,
  FtmsControlError,
  FtmsRangeError,
  type FtmsTransport,
  type MachineStatus,
  type TrainerTelemetry,
  type Trainer,
  type Unsubscribe,
} from "../src/index.js";
import { createMockTrainer, MockFtmsTransport } from "../src/testing.js";
import { createTrainer } from "../src/transport.js";
import { FTMS_UUIDS } from "../src/uuids.js";

class SelectiveFailureTransport implements FtmsTransport {
  constructor(
    readonly inner: MockFtmsTransport,
    private readonly failures: {
      read?: number;
      subscribe?: number;
      disconnect?: boolean;
      unsubscribe?: boolean;
      featureBits?: { machine: number; target: number };
    } = {},
  ) {}

  get isConnected(): boolean {
    return this.inner.isConnected;
  }

  get deviceName(): string | undefined {
    return this.inner.deviceName;
  }

  connect(): Promise<void> {
    return this.inner.connect();
  }

  disconnect(): Promise<void> {
    if (this.failures.disconnect) return Promise.reject(new Error("disconnect failed"));
    return this.inner.disconnect();
  }

  read(characteristic: number): Promise<DataView> {
    if (characteristic === this.failures.read) return Promise.reject(new Error("read failed"));
    if (characteristic === FTMS_UUIDS.feature && this.failures.featureBits) {
      const bytes = new Uint8Array(8);
      const view = new DataView(bytes.buffer);
      view.setUint32(0, this.failures.featureBits.machine, true);
      view.setUint32(4, this.failures.featureBits.target, true);
      return Promise.resolve(view);
    }
    return this.inner.read(characteristic);
  }

  write(characteristic: number, value: Uint8Array): Promise<void> {
    return this.inner.write(characteristic, value);
  }

  subscribe(characteristic: number, listener: (value: DataView) => void): Promise<Unsubscribe> {
    if (characteristic === this.failures.subscribe) {
      return Promise.reject(new Error("subscribe failed"));
    }
    return this.inner.subscribe(characteristic, listener).then((unsubscribe) => {
      if (!this.failures.unsubscribe) return unsubscribe;
      return () => {
        unsubscribe();
        throw new Error("unsubscribe failed");
      };
    });
  }

  onDisconnect(listener: () => void): Unsubscribe {
    return this.inner.onDisconnect(listener);
  }
}

function manuallyAcknowledgedTrainer(): {
  trainer: Trainer;
  write: MockInstance<MockFtmsTransport["write"]>;
  notify: (uuid: number, ...bytes: number[]) => void;
} {
  const transport = new MockFtmsTransport();
  const notifications = new Map<number, (value: DataView) => void>();
  vi.spyOn(transport, "subscribe").mockImplementation(async (uuid, listener) => {
    notifications.set(uuid, listener);
    return () => {
      notifications.delete(uuid);
    };
  });
  const write = vi.spyOn(transport, "write").mockResolvedValue(undefined);
  const trainer = createTrainer(transport, { commandTimeoutMs: 500, autoStartTelemetry: false });
  const notify = (uuid: number, ...bytes: number[]): void => {
    notifications.get(uuid)?.(new DataView(Uint8Array.from(bytes).buffer));
  };
  return { trainer, write, notify };
}

describe("FtmsTrainer with the simulated transport", () => {
  it("does not revoke acquired control from a quarantined late command rejection", async () => {
    vi.useFakeTimers();
    const { trainer, notify } = manuallyAcknowledgedTrainer();
    try {
      await trainer.connect();
      const power = expect(trainer.setTargetPower(100)).rejects.toMatchObject({
        code: FTMS_ERROR_CODE.commandTimeout,
      });
      await vi.advanceTimersByTimeAsync(500);
      await power;
      const control = trainer.acquireControl();
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x00, 0x01);
      await control;
      const responses = vi.fn();
      trainer.controlResponses.subscribe(responses);

      notify(FTMS_UUIDS.controlPoint, 0x80, 0x05, 0x05);

      expect(trainer.control.current).toBe("owned");
      expect(responses).not.toHaveBeenCalled();
      const retry = trainer.setTargetPower(100);
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x05, 0x01);
      await retry;
      expect(trainer.control.current).toBe("owned");
    } finally {
      await trainer.disconnect();
      vi.useRealTimers();
    }
  });

  it.each(["stop", "pause", "reset"] as const)(
    "%s cancels an earlier queued Start",
    async (operation) => {
      const { trainer, write, notify } = manuallyAcknowledgedTrainer();
      await trainer.connect();
      const control = trainer.acquireControl();
      const start = expect(trainer.start()).rejects.toMatchObject({
        code: FTMS_ERROR_CODE.commandSuperseded,
      });
      const safety = trainer[operation]();
      await start;
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x00, 0x01);
      await control;
      const opcode = operation === "reset" ? 0x01 : 0x08;
      expect(write).toHaveBeenCalledTimes(2);
      expect(write).toHaveBeenLastCalledWith(
        FTMS_UUIDS.controlPoint,
        expect.objectContaining({ 0: opcode }),
        expect.any(AbortSignal),
      );
      notify(FTMS_UUIDS.controlPoint, 0x80, opcode, 0x01);
      await safety;
      expect(write).toHaveBeenCalledTimes(2);
      expect(trainer.activity.current).toBe(operation === "pause" ? "paused" : "idle");
      await trainer.disconnect();
    },
  );

  it.each([
    ["reset", [0x01], "idle"],
    ["stop", [0x02, 0x01], "idle"],
    ["pause", [0x02, 0x02], "paused"],
    ["safety stop", [0x03], "idle"],
  ] as const)(
    "cancels active and queued motion after a trainer %s",
    async (_, status, activity) => {
      const { trainer, write, notify } = manuallyAcknowledgedTrainer();
      await trainer.connect();
      try {
        const starting = expect(trainer.start()).rejects.toMatchObject({
          code: FTMS_ERROR_CODE.invalidState,
        });
        const target = expect(trainer.setTargetPower(160)).rejects.toMatchObject({
          code: FTMS_ERROR_CODE.invalidState,
        });
        const retry = expect(trainer.start()).rejects.toMatchObject({
          code: FTMS_ERROR_CODE.invalidState,
        });
        notify(FTMS_UUIDS.machineStatus, ...status);
        await Promise.all([starting, target, retry]);
        expect(write).toHaveBeenCalledOnce();
        notify(FTMS_UUIDS.controlPoint, 0x80, 0x07, 0x01);
        expect(trainer.activity.current).toBe(activity);
        expect(write).toHaveBeenCalledOnce();
        const resumed = trainer.start();
        notify(FTMS_UUIDS.controlPoint, 0x80, 0x07, 0x01);
        await resumed;
        expect(trainer.activity.current).toBe("running");
      } finally {
        await trainer.disconnect();
      }
    },
  );

  it("preserves a reset between a control ACK and its promise continuation", async () => {
    const { trainer, notify } = manuallyAcknowledgedTrainer();
    await trainer.connect();
    try {
      const acquired = expect(trainer.acquireControl()).rejects.toMatchObject({
        code: FTMS_ERROR_CODE.invalidState,
      });
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x00, 0x01);
      notify(FTMS_UUIDS.machineStatus, 0x01);
      await acquired;
      expect(trainer.control.current).toBe("unavailable");
    } finally {
      await trainer.disconnect();
    }
  });

  it.each(["pause", "stop", "reset"] as const)(
    "blocks new motion until %s settles",
    async (action) => {
      const { trainer, write, notify } = manuallyAcknowledgedTrainer();
      await trainer.connect();
      try {
        const stopping = trainer[action]();
        const blocked = expect(trainer.start()).rejects.toMatchObject({
          code: FTMS_ERROR_CODE.invalidState,
        });
        notify(FTMS_UUIDS.controlPoint, 0x80, action === "reset" ? 0x01 : 0x08, 0x01);
        await Promise.all([stopping, blocked]);
        expect(write).toHaveBeenCalledOnce();
      } finally {
        await trainer.disconnect();
      }
    },
  );

  it("blocks a synchronous Start from a stopping subscriber before writing to the trainer", async () => {
    const transport = new MockFtmsTransport();
    const trainer = createTrainer(transport);
    await trainer.connect();
    try {
      await trainer.acquireControl();
      let attempted: Promise<unknown> | undefined;
      trainer.activity.subscribe((state) => {
        if (state === "stopping") attempted = trainer.start().catch((error: unknown) => error);
      });
      await trainer.stop();
      expect(transport.commandHistory).toEqual([0x00, 0x08]);
      await expect(attempted).resolves.toMatchObject({ code: FTMS_ERROR_CODE.invalidState });
      await trainer.start();
      expect(transport.commandHistory).toEqual([0x00, 0x08, 0x07]);
    } finally {
      await trainer.disconnect();
    }
  });

  it("keeps a late Start response and status from overriding a pending Stop", async () => {
    const { trainer, notify } = manuallyAcknowledgedTrainer();
    await trainer.connect();
    try {
      const starting = expect(trainer.start()).rejects.toMatchObject({
        code: FTMS_ERROR_CODE.commandSuperseded,
      });
      const stopping = trainer.stop();
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x07, 0x01);
      notify(FTMS_UUIDS.machineStatus, 0x04);
      await starting;
      expect(trainer.activity.current).toBe("stopping");
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x08, 0x01);
      await stopping;
      expect(trainer.activity.current).toBe("idle");
    } finally {
      await trainer.disconnect();
    }
  });

  it("retains ownership while pausing and ignores a stale Pause ACK after a safety stop", async () => {
    const { trainer, notify } = manuallyAcknowledgedTrainer();
    await trainer.connect();
    try {
      const control = trainer.acquireControl();
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x00, 0x01);
      await control;
      const pause = trainer.pause();
      await expect(trainer.acquireControl()).rejects.toMatchObject({
        code: FTMS_ERROR_CODE.invalidState,
      });
      expect(trainer.control.current).toBe("owned");
      notify(FTMS_UUIDS.machineStatus, 0x03);
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x08, 0x01);
      await pause;
      expect(trainer.activity.current).toBe("idle");
    } finally {
      await trainer.disconnect();
    }
  });

  it("never sends a queued Start after an unacknowledged setpoint times out", async () => {
    vi.useFakeTimers();
    const { trainer, write, notify } = manuallyAcknowledgedTrainer();
    try {
      await trainer.connect();
      const target = expect(trainer.setTargetPower(150)).rejects.toMatchObject({
        code: FTMS_ERROR_CODE.commandTimeout,
      });
      const start = expect(trainer.start()).rejects.toMatchObject({
        code: FTMS_ERROR_CODE.invalidState,
      });
      await vi.advanceTimersByTimeAsync(500);
      await Promise.all([start, target]);
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x05, 0x01);
      expect(write).toHaveBeenCalledOnce();
    } finally {
      await trainer.disconnect();
      vi.useRealTimers();
    }
  });

  it("keeps a queued Stop but discards stale acknowledgements on disconnect", async () => {
    const { trainer, write, notify } = manuallyAcknowledgedTrainer();
    await trainer.connect();
    try {
      const starting = expect(trainer.start()).rejects.toMatchObject({
        code: FTMS_ERROR_CODE.invalidState,
      });
      const stop = expect(trainer.stop()).rejects.toMatchObject({
        code: FTMS_ERROR_CODE.operationClosed,
      });
      notify(FTMS_UUIDS.machineStatus, 0x03);
      await starting;
      expect(write).toHaveBeenCalledOnce();
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x07, 0x01);
      expect(write).toHaveBeenCalledTimes(2);
      expect(write.mock.calls[1]?.[1][0]).toBe(0x08);
      await trainer.disconnect();
      await stop;
      expect(trainer.activity.current).toBe("idle");
    } finally {
      await trainer.disconnect();
    }
  });

  it.each(["status", "rejection"] as const)(
    "cancels queued commands when control is lost through %s",
    async (signal) => {
      const { trainer, write, notify } = manuallyAcknowledgedTrainer();
      await trainer.connect();
      const control = expect(trainer.acquireControl()).rejects.toThrow();
      const power = expect(trainer.setTargetPower(100)).rejects.toThrow("control was lost");
      if (signal === "status") notify(FTMS_UUIDS.machineStatus, 0xff);
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x00, signal === "status" ? 0x01 : 0x05);
      await Promise.all([control, power]);
      expect(write).toHaveBeenCalledOnce();
      expect(trainer.control.current).toBe("revoked");
      await trainer.disconnect();
    },
  );

  it("does not become ready or retain a telemetry subscription after a setup disconnect", async () => {
    const transport = new MockFtmsTransport();
    const subscribe = transport.subscribe.bind(transport);
    let finish: (() => void) | undefined;
    const unsubscribe = vi.fn();
    vi.spyOn(transport, "subscribe").mockImplementation((uuid, listener) => {
      if (uuid !== FTMS_UUIDS.indoorBikeData) return subscribe(uuid, listener);
      return new Promise((resolve) => {
        finish = () => resolve(unsubscribe);
      });
    });
    const trainer = createTrainer(transport);
    const connecting = expect(trainer.connect()).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.operationClosed,
    });
    await vi.waitFor(() => expect(finish).toBeDefined());
    await transport.disconnect();
    finish?.();
    await connecting;
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(trainer.connection.current).not.toBe("ready");
    expect(trainer.capabilities.current).toBeNull();
  });

  it("discovers capabilities, controls ERG mode, and emits telemetry", async () => {
    const trainer = createMockTrainer({}, { commandTimeoutMs: 500 });
    expect(trainer.connection.current).toBe("disconnected");
    expect(trainer.control.current).toBe("unavailable");
    expect(trainer.activity.current).toBe("idle");

    const connectionStates: string[] = [];
    const activityStates: string[] = [];
    const unsubscribeConnection = trainer.connection.subscribe((state) => {
      connectionStates.push(state);
    });
    const unsubscribeActivity = trainer.activity.subscribe((state) => {
      activityStates.push(state);
    });

    const capabilities = await trainer.connect();
    expect(capabilities.supportsPowerTarget).toBe(true);
    expect(capabilities.powerRange).toEqual({ minimum: 0, maximum: 1800, increment: 1 });
    expect(trainer.connection.current).toBe("ready");
    expect(connectionStates).toEqual(["disconnected", "connecting", "ready"]);

    await trainer.acquireControl();
    expect(trainer.control.current).toBe("owned");
    await trainer.setTargetPower(200);
    await trainer.start();
    expect(trainer.activity.current).toBe("running");

    const telemetry = await new Promise<TrainerTelemetry>((resolve) => {
      const unsubscribe = trainer.telemetry.subscribe((value) => {
        if (value && (value.instantaneousPowerWatts ?? 0) > 0) {
          unsubscribe();
          resolve(value);
        }
      });
    });

    expect(telemetry.instantaneousCadenceRpm).toBeGreaterThan(0);
    expect(telemetry.instantaneousPowerWatts).toBeGreaterThan(0);
    await trainer.stop();
    expect(trainer.activity.current).toBe("idle");
    expect(activityStates).toEqual(["idle", "running", "stopping", "idle"]);
    await trainer.disconnect();
    expect(trainer.connection.current).toBe("disconnected");
    expect(trainer.telemetry.current).toBeNull();
    unsubscribeConnection();
    unsubscribeActivity();
  });

  it("surfaces control-not-permitted responses", async () => {
    const trainer = createMockTrainer({}, { commandTimeoutMs: 500 });
    await trainer.connect();
    await expect(trainer.start()).rejects.toBeInstanceOf(FtmsControlError);
    expect(trainer.control.current).toBe("revoked");
    await trainer.disconnect();
  });

  it("preserves revoked ownership when the request for control is denied", async () => {
    const { trainer, write, notify } = manuallyAcknowledgedTrainer();
    await trainer.connect();
    try {
      const acquired = expect(trainer.acquireControl()).rejects.toBeInstanceOf(FtmsControlError);
      await vi.waitFor(() => expect(write).toHaveBeenCalled());
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x00, 0x05);
      await acquired;
      expect(trainer.control.current).toBe("revoked");
    } finally {
      await trainer.disconnect();
    }
  });

  it("does not restore revoked control from a delayed acknowledgement", async () => {
    const { trainer, write, notify } = manuallyAcknowledgedTrainer();
    await trainer.connect();
    try {
      const acquired = expect(trainer.acquireControl()).rejects.toThrow("control was lost");
      await vi.waitFor(() => expect(write).toHaveBeenCalled());
      notify(FTMS_UUIDS.machineStatus, 0xff);
      expect(trainer.control.current).toBe("revoked");
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x00, 0x01);
      await acquired;
      expect(trainer.control.current).toBe("revoked");

      const retry = trainer.acquireControl();
      await vi.waitFor(() => expect(write).toHaveBeenCalledTimes(2));
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x00, 0x01);
      await retry;
      expect(trainer.control.current).toBe("owned");
    } finally {
      await trainer.disconnect();
    }
  });

  it("does not report running when control is lost before Start is acknowledged", async () => {
    const { trainer, write, notify } = manuallyAcknowledgedTrainer();
    await trainer.connect();
    try {
      const acquired = trainer.acquireControl();
      await vi.waitFor(() => expect(write).toHaveBeenCalledTimes(1));
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x00, 0x01);
      await acquired;

      const started = expect(trainer.start()).rejects.toThrow("control was lost");
      await vi.waitFor(() => expect(write).toHaveBeenCalledTimes(2));
      notify(FTMS_UUIDS.machineStatus, 0xff);
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x07, 0x01);
      await started;
      expect(trainer.control.current).toBe("revoked");
      expect(trainer.activity.current).toBe("idle");
    } finally {
      await trainer.disconnect();
    }
  });

  it("preserves control loss in the microtask after acquisition is acknowledged", async () => {
    const { trainer, notify } = manuallyAcknowledgedTrainer();
    await trainer.connect();
    try {
      const acquired = trainer.acquireControl();
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x00, 0x01);
      queueMicrotask(() => notify(FTMS_UUIDS.machineStatus, 0xff));
      await acquired;
      expect(trainer.control.current).toBe("revoked");
      expect(trainer.activity.current).toBe("idle");
    } finally {
      await trainer.disconnect();
    }
  });

  it("preserves control loss in the microtask after Start is acknowledged", async () => {
    const { trainer, notify } = manuallyAcknowledgedTrainer();
    await trainer.connect();
    try {
      const acquired = trainer.acquireControl();
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x00, 0x01);
      await acquired;

      const started = trainer.start();
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x07, 0x01);
      queueMicrotask(() => notify(FTMS_UUIDS.machineStatus, 0xff));
      await started;
      expect(trainer.control.current).toBe("revoked");
      expect(trainer.activity.current).toBe("idle");
    } finally {
      await trainer.disconnect();
    }
  });

  it("distinguishes wheel circumference changes from control permission loss", async () => {
    const { trainer, write, notify } = manuallyAcknowledgedTrainer();
    await trainer.connect();
    try {
      const acquired = trainer.acquireControl();
      await vi.waitFor(() => expect(write).toHaveBeenCalledOnce());
      notify(FTMS_UUIDS.controlPoint, 0x80, 0x00, 0x01);
      await acquired;

      const status = vi.fn();
      trainer.machineStatus.subscribe(status);
      notify(FTMS_UUIDS.machineStatus, 0x13, 0x08, 0x52);
      expect(trainer.control.current).toBe("owned");
      expect(status).toHaveBeenLastCalledWith(Uint8Array.of(0x13, 0x08, 0x52));

      notify(FTMS_UUIDS.machineStatus, 0xff);
      expect(trainer.control.current).toBe("revoked");
      expect(status).toHaveBeenLastCalledWith(Uint8Array.of(0xff));
    } finally {
      await trainer.disconnect();
    }
  });

  it("runs only one FTMS control procedure at a time", async () => {
    vi.useFakeTimers();
    try {
      const transport = new MockFtmsTransport({ controlResponseDelayMs: 25 });
      const trainer = createTrainer(transport, { commandTimeoutMs: 500 });
      await trainer.connect();

      const acquire = trainer.acquireControl();
      const start = trainer.start();
      const power = trainer.setTargetPower(225);

      await vi.advanceTimersByTimeAsync(0);
      expect(transport.commandHistory).toEqual([0x00]);

      await vi.advanceTimersByTimeAsync(25);
      await acquire;
      expect(transport.commandHistory).toEqual([0x00, 0x07]);

      await vi.advanceTimersByTimeAsync(25);
      await start;
      expect(transport.commandHistory).toEqual([0x00, 0x07, 0x05]);

      await vi.advanceTimersByTimeAsync(25);
      await power;
      await trainer.disconnect();
    } finally {
      vi.useRealTimers();
    }
  });

  it("shares concurrent connection attempts and installs one subscription set", async () => {
    const transport = new MockFtmsTransport();
    const trainer = createTrainer(transport);

    const [first, second] = await Promise.all([trainer.connect(), trainer.connect()]);

    expect(first).toEqual(second);
    expect(transport.connectCount).toBe(1);
    expect(transport.subscriptionCount(0x2ad9)).toBe(1);
    expect(transport.subscriptionCount(0x2ad2)).toBe(1);
    expect(transport.subscriptionCount(0x2ada)).toBe(1);
    await trainer.disconnect();
  });

  it.each([
    [0x05, "target-speed-changed", [0xc4, 9], { speedKph: 25 }],
    [0x06, "target-inclination-changed", [0xf1, 0xff], { inclinationPercent: -1.5 }],
    [0x07, "target-resistance-changed", [45, 0], { resistanceLevel: 4.5 }],
    [0x08, "target-power-changed", [44, 1], { powerWatts: 300 }],
    [0x09, "target-heart-rate-changed", [150], { heartRateBpm: 150 }],
    [0x0a, "target-energy-changed", [244, 1], { energyKcal: 500 }],
    [0x0b, "target-steps-changed", [100, 0], { steps: 100 }],
    [0x0c, "target-strides-changed", [200, 0], { strides: 200 }],
    [0x0d, "target-distance-changed", [0xa0, 0x86, 1], { distanceMeters: 100000 }],
    [0x0e, "target-training-time-changed", [8, 7], { timeSeconds: 1800 }],
    [
      0x0f,
      "target-time-two-heart-rate-zones-changed",
      [60, 0, 90, 0],
      { fatBurnSeconds: 60, fitnessSeconds: 90 },
    ],
    [
      0x10,
      "target-time-three-heart-rate-zones-changed",
      [60, 0, 90, 0, 30, 0],
      { lightSeconds: 60, moderateSeconds: 90, hardSeconds: 30 },
    ],
    [
      0x11,
      "target-time-five-heart-rate-zones-changed",
      [120, 0, 60, 0, 90, 0, 30, 0, 10, 0],
      {
        veryLightSeconds: 120,
        lightSeconds: 60,
        moderateSeconds: 90,
        hardSeconds: 30,
        maximumSeconds: 10,
      },
    ],
    [
      0x12,
      "simulation-parameters-changed",
      [0xe8, 3, 0x38, 0xff, 40, 50],
      { windSpeedMps: 1, gradePercent: -2, rollingResistance: 0.004, windResistanceKgPerM: 0.5 },
    ],
    [0x13, "wheel-circumference-changed", [0x08, 0x52], { circumferenceMm: 2100 }],
    [0x14, "spin-down-status", [4], { statusCode: 4, status: "stop-pedaling" }],
    [0x15, "target-cadence-changed", [171, 0], { cadenceRpm: 85.5 }],
    [0x7e, "unknown", [0xab], undefined],
  ] as const)(
    "forwards status %i (%s) without interrupting an active ride",
    async (opcode, kind, bytes, decodedParameters) => {
      const transport = new MockFtmsTransport();
      const trainer = createTrainer(transport);
      await trainer.connect();
      try {
        await trainer.acquireControl();
        await trainer.start();
        const statuses: MachineStatus[] = [];
        trainer.machineStatusEvents.subscribe((status) => statuses.push(status));
        const target = trainer.setTargetPower(170);
        transport.emitNotification(FTMS_UUIDS.machineStatus, Uint8Array.of(opcode, ...bytes));
        await target;
        expect(statuses).toEqual([
          { opcode, kind, parameters: Uint8Array.from(bytes), decodedParameters },
        ]);
        expect(trainer.control.current).toBe("owned");
        expect(trainer.activity.current).toBe("running");
        expect(trainer.connection.current).toBe("ready");
      } finally {
        await trainer.disconnect();
      }
    },
  );

  it("turns machine-status notifications into typed state transitions", async () => {
    const transport = new MockFtmsTransport();
    const trainer = createTrainer(transport);
    const statuses: MachineStatus[] = [];
    trainer.machineStatusEvents.subscribe((status) => statuses.push(status));
    await trainer.connect();
    await trainer.acquireControl();
    await trainer.start();
    expect(trainer.activity.current).toBe("running");

    transport.loseControl();

    expect(statuses.at(-1)).toMatchObject({ opcode: 0xff, kind: "control-permission-lost" });
    expect(trainer.control.current).toBe("revoked");
    expect(trainer.activity.current).toBe("idle");
    await trainer.disconnect();
  });

  it("supports the complete controlled-session lifecycle", async () => {
    const transport = new MockFtmsTransport();
    const trainer = createTrainer(transport);
    await trainer.connect();
    await trainer.acquireControl();

    await expect(trainer.setTargetPower(200.5)).rejects.toBeInstanceOf(FtmsRangeError);
    await expect(trainer.setTargetPower(2_000)).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.valueOutOfRange,
    });
    await trainer.setResistanceLevel(10);
    await trainer.setSimulation({ gradePercent: 3 });
    await trainer.start();
    await trainer.pause();
    expect(trainer.activity.current).toBe("paused");
    await trainer.reset();

    expect(trainer.control.current).toBe("unavailable");
    expect(trainer.activity.current).toBe("idle");
    expect(transport.commandHistory).toEqual([0x00, 0x04, 0x11, 0x07, 0x08, 0x01]);
    await trainer.disconnect();
  });

  it("supports explicitly configured legacy FTMS 1.0 resistance encoding", async () => {
    const transport = new MockFtmsTransport({ resistanceControlFormat: "uint8" });
    const trainer = createTrainer(transport, { resistanceControlFormat: "uint8" });
    const capabilities = await trainer.connect();
    expect(capabilities.resistanceRange).toEqual({ minimum: 0, maximum: 20, increment: 1 });
    expect((await transport.read(FTMS_UUIDS.supportedResistanceRange)).byteLength).toBe(3);
    await trainer.acquireControl();

    await expect(trainer.setResistanceLevel(12.5)).rejects.toBeInstanceOf(FtmsRangeError);
    await expect(trainer.setResistanceLevel(12)).resolves.toMatchObject({
      requestOpcode: 0x04,
    });
    await trainer.disconnect();
  });

  it.each([
    {
      command: "sint16" as const,
      range: Uint8Array.of(1, 21, 2),
      expected: { minimum: 1, maximum: 21, increment: 2 },
      target: 13,
      payload: Uint8Array.of(0x04, 130, 0),
    },
    {
      command: "uint8" as const,
      range: Uint8Array.of(0, 0, 200, 0, 1, 0),
      expected: { minimum: 0, maximum: 20, increment: 0.1 },
      target: 12.5,
      payload: Uint8Array.of(0x04, 125),
    },
  ])("discovers range independently of $command command encoding", async (testCase) => {
    const transport = new MockFtmsTransport({ resistanceControlFormat: testCase.command });
    const read = transport.read.bind(transport);
    vi.spyOn(transport, "read").mockImplementation((uuid) =>
      uuid === FTMS_UUIDS.supportedResistanceRange
        ? Promise.resolve(new DataView(testCase.range.buffer))
        : read(uuid),
    );
    const write = vi.spyOn(transport, "write");
    const trainer = createTrainer(transport, { resistanceControlFormat: testCase.command });
    try {
      const capabilities = await trainer.connect();
      expect(capabilities.resistanceRange).toEqual(testCase.expected);
      await trainer.acquireControl();
      await trainer.setResistanceLevel(testCase.target);
      expect(write).toHaveBeenLastCalledWith(
        FTMS_UUIDS.controlPoint,
        testCase.payload,
        expect.any(AbortSignal),
      );
    } finally {
      await trainer.disconnect();
    }
  });

  it("rejects malformed resistance discovery in strict mode", async () => {
    const transport = new MockFtmsTransport();
    const read = transport.read.bind(transport);
    vi.spyOn(transport, "read").mockImplementation((uuid) =>
      uuid === FTMS_UUIDS.supportedResistanceRange
        ? Promise.resolve(new DataView(new ArrayBuffer(4)))
        : read(uuid),
    );
    const trainer = createTrainer(transport);
    await expect(trainer.connect()).rejects.toMatchObject({ code: FTMS_ERROR_CODE.invalidPacket });
    expect(transport.isConnected).toBe(false);
    expect(trainer.capabilities.current).toBeNull();
  });

  it("fails closed when an advertised mandatory range cannot be read", async () => {
    const transport = new SelectiveFailureTransport(new MockFtmsTransport(), {
      read: FTMS_UUIDS.supportedPowerRange,
    });
    const trainer = createTrainer(transport);

    await expect(trainer.connect()).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.transportFailure,
    });

    expect(trainer.connection.current).toBe("error");
    expect(transport.isConnected).toBe(false);
    expect(trainer.capabilities.current).toBeNull();
  });

  it("offers an explicit lenient mode for non-conformant devices", async () => {
    const transport = new SelectiveFailureTransport(new MockFtmsTransport(), {
      read: FTMS_UUIDS.supportedPowerRange,
    });
    const trainer = createTrainer(transport, { strictProtocol: false });
    const errors: Error[] = [];
    trainer.errors.subscribe((error) => errors.push(error));

    const capabilities = await trainer.connect();

    expect(capabilities.supportsPowerTarget).toBe(true);
    expect(capabilities.powerRange).toBeUndefined();
    expect(errors).toHaveLength(1);
    await trainer.disconnect();
  });

  it("requires Machine Status when control is exposed in strict mode", async () => {
    const transport = new SelectiveFailureTransport(new MockFtmsTransport(), {
      subscribe: FTMS_UUIDS.machineStatus,
    });
    const trainer = createTrainer(transport);

    await expect(trainer.connect()).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.transportFailure,
    });
    expect(transport.isConnected).toBe(false);
  });

  it("clears live state after an unexpected transport disconnect", async () => {
    const transport = new MockFtmsTransport();
    const trainer = createTrainer(transport);
    await trainer.connect();
    await trainer.acquireControl();
    await trainer.start();

    await transport.disconnect();

    expect(trainer.connection.current).toBe("disconnected");
    expect(trainer.control.current).toBe("unavailable");
    expect(trainer.activity.current).toBe("idle");
    expect(trainer.capabilities.current).toBeNull();
    expect(trainer.telemetry.current).toBeNull();
  });

  it("routes subscriber exceptions to the trainer error stream", () => {
    const trainer = createMockTrainer();
    const errors: Error[] = [];
    trainer.errors.subscribe((error) => errors.push(error));

    trainer.connection.subscribe(() => {
      throw new Error("consumer failed");
    });

    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ code: FTMS_ERROR_CODE.unknown });
  });

  it("guards unavailable capabilities and supports telemetry opt-out", async () => {
    const transport = new SelectiveFailureTransport(new MockFtmsTransport(), {
      featureBits: { machine: 0, target: 0 },
    });
    const trainer = createTrainer(transport, { autoStartTelemetry: false });

    await expect(trainer.setTargetPower(100)).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.notConnected,
    });
    await trainer.connect();

    await expect(trainer.setTargetPower(100)).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.unsupportedCapability,
    });
    await expect(trainer.setResistanceLevel(5)).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.unsupportedCapability,
    });
    await expect(trainer.setSimulation({ gradePercent: 1 })).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.unsupportedCapability,
    });
    expect(transport.inner.subscriptionCount(FTMS_UUIDS.indoorBikeData)).toBe(0);
    await trainer.disconnect();
  });

  it("surfaces malformed telemetry and status without corrupting state", async () => {
    const transport = new MockFtmsTransport();
    const trainer = createTrainer(transport);
    const errors: Error[] = [];
    const rawStatuses: Uint8Array[] = [];
    trainer.errors.subscribe((error) => errors.push(error));
    trainer.machineStatus.subscribe((status) => rawStatuses.push(status));
    await trainer.connect();

    transport.emitNotification(FTMS_UUIDS.indoorBikeData, new Uint8Array());
    transport.emitNotification(FTMS_UUIDS.machineStatus, Uint8Array.of(0x02));
    transport.emitNotification(FTMS_UUIDS.machineStatus, Uint8Array.of(0x7e));

    expect(errors).toHaveLength(2);
    expect(rawStatuses).toEqual([Uint8Array.of(0x02), Uint8Array.of(0x7e)]);
    expect(trainer.connection.current).toBe("ready");
    await trainer.disconnect();
  });

  it("keeps Machine Status optional only in explicit lenient mode", async () => {
    const transport = new SelectiveFailureTransport(new MockFtmsTransport(), {
      subscribe: FTMS_UUIDS.machineStatus,
    });
    const trainer = createTrainer(transport, { strictProtocol: false });
    const errors: Error[] = [];
    trainer.errors.subscribe((error) => errors.push(error));

    await trainer.connect();

    expect(trainer.connection.current).toBe("ready");
    expect(errors).toHaveLength(1);
    await trainer.disconnect();
  });

  it("resets stopping state and emits the failure when stop is rejected", async () => {
    const trainer = createMockTrainer();
    const errors: Error[] = [];
    trainer.errors.subscribe((error) => errors.push(error));
    await trainer.connect();

    await expect(trainer.stop()).rejects.toBeInstanceOf(FtmsControlError);

    expect(trainer.activity.current).toBe("idle");
    expect(errors).toHaveLength(1);
    await trainer.disconnect();
  });

  it("makes cached connect and concurrent disconnect calls idempotent", async () => {
    const transport = new MockFtmsTransport();
    const trainer = createTrainer(transport);
    const first = await trainer.connect();

    await expect(trainer.connect()).resolves.toBe(first);
    await Promise.all([trainer.disconnect(), trainer.disconnect()]);

    expect(transport.connectCount).toBe(1);
    expect(trainer.connection.current).toBe("disconnected");
  });

  it("reaches disconnected state and reports a transport disconnect failure", async () => {
    const transport = new SelectiveFailureTransport(new MockFtmsTransport(), {
      disconnect: true,
    });
    const trainer = createTrainer(transport);
    const errors: Error[] = [];
    trainer.errors.subscribe((error) => errors.push(error));
    await trainer.connect();

    await expect(trainer.disconnect()).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.transportFailure,
    });

    expect(trainer.connection.current).toBe("disconnected");
    expect(errors).toHaveLength(1);
    await transport.inner.disconnect();
  });

  it("isolates transport unsubscribe failures during cleanup", async () => {
    const transport = new SelectiveFailureTransport(new MockFtmsTransport(), {
      unsubscribe: true,
    });
    const trainer = createTrainer(transport);
    const errors: Error[] = [];
    trainer.errors.subscribe((error) => errors.push(error));
    await trainer.connect();

    await trainer.disconnect();

    expect(errors.length).toBeGreaterThan(0);
    expect(trainer.connection.current).toBe("disconnected");
  });

  it("lets stop overtake and cancel queued setpoints", async () => {
    vi.useFakeTimers();
    try {
      const transport = new MockFtmsTransport({ controlResponseDelayMs: 25 });
      const trainer = createTrainer(transport, { commandTimeoutMs: 100 });
      await trainer.connect();
      const acquire = trainer.acquireControl();
      await vi.advanceTimersByTimeAsync(25);
      await acquire;

      const active = trainer.setTargetPower(100);
      const queued = trainer.setTargetPower(110);
      const queuedRejection = expect(queued).rejects.toMatchObject({
        code: FTMS_ERROR_CODE.commandSuperseded,
      });
      const stop = trainer.stop();

      await queuedRejection;
      await vi.advanceTimersByTimeAsync(25);
      await active;
      expect(transport.commandHistory).toEqual([0x00, 0x05, 0x08]);
      await vi.advanceTimersByTimeAsync(25);
      await stop;
      expect(trainer.activity.current).toBe("idle");
      await trainer.disconnect();
    } finally {
      vi.useRealTimers();
    }
  });
});
