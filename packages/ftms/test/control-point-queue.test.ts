import { describe, expect, it, vi } from "vitest";
import { startCommand, stopCommand, targetPowerCommand } from "../src/commands.js";
import { ControlPointQueue } from "../src/control-point-queue.js";
import { FTMS_ERROR_CODE, FtmsProtocolError } from "../src/errors.js";
import { MockFtmsTransport } from "../src/mock-transport.js";
import { FTMS_UUIDS } from "../src/uuids.js";

class RejectingWriteTransport extends MockFtmsTransport {
  override write(): Promise<void> {
    return Promise.reject(new Error("write failed"));
  }
}

class RejectingSubscribeTransport extends MockFtmsTransport {
  override subscribe(
    characteristic: string,
    listener: (value: DataView) => void,
  ): Promise<() => void> {
    if (characteristic === FTMS_UUIDS.controlPoint) {
      return Promise.reject(new Error("subscribe failed"));
    }
    return super.subscribe(characteristic, listener);
  }
}

describe("ControlPointQueue", () => {
  it("releases a subscription that finishes after close without reopening commands", async () => {
    const transport = new MockFtmsTransport();
    await transport.connect();
    let finish: ((unsubscribe: () => void) => void) | undefined;
    vi.spyOn(transport, "subscribe").mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const queue = new ControlPointQueue(transport, 100);
    const opening = expect(queue.open()).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.operationClosed,
    });
    queue.close();
    const unsubscribe = vi.fn();
    finish?.(unsubscribe);
    await opening;
    expect(unsubscribe).toHaveBeenCalledOnce();
    await expect(queue.execute(stopCommand())).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.operationClosed,
    });
    await queue.open();
    await expect(queue.execute(stopCommand())).resolves.toMatchObject({ requestOpcode: 0x08 });
    queue.close();
    await transport.disconnect();
  });

  it("quarantines a timed-out opcode until its late response is discarded", async () => {
    vi.useFakeTimers();
    try {
      const options = { controlResponseDelayMs: 100 };
      const transport = new MockFtmsTransport(options);
      await transport.connect();
      const queue = new ControlPointQueue(transport, 10);
      await queue.open();
      const responses = vi.fn();
      queue.responses.subscribe(responses);

      const first = queue.execute(targetPowerCommand(100));
      const firstRejection = expect(first).rejects.toMatchObject({
        code: FTMS_ERROR_CODE.commandTimeout,
      });
      await vi.advanceTimersByTimeAsync(10);
      await firstRejection;

      await expect(queue.execute(targetPowerCommand(110))).rejects.toMatchObject({
        code: FTMS_ERROR_CODE.commandDesynchronized,
      });

      await vi.advanceTimersByTimeAsync(90);
      expect(responses).not.toHaveBeenCalled();
      options.controlResponseDelayMs = 5;
      const third = queue.execute(targetPowerCommand(120));
      await vi.advanceTimersByTimeAsync(5);
      await expect(third).resolves.toMatchObject({ requestOpcode: 0x05 });
      expect(responses).toHaveBeenCalledOnce();
      queue.close();
      await transport.disconnect();
    } finally {
      vi.useRealTimers();
    }
  });

  it("cancels queued motion and quarantines a timed out, interrupted command only once", async () => {
    vi.useFakeTimers();
    const transport = new MockFtmsTransport({ controlResponseDelayMs: 100 });
    const queue = new ControlPointQueue(transport, 10);
    try {
      await transport.connect();
      await queue.open();
      const phases: string[] = [];
      queue.commandEvents.subscribe((event) => {
        if (event.id === 1) phases.push(event.phase);
      });
      const responses = vi.fn();
      queue.responses.subscribe(responses);
      const first = expect(queue.execute(targetPowerCommand(100))).rejects.toThrow("paused");
      queue.interrupt(new Error("paused"));
      const retry = expect(queue.execute(targetPowerCommand(110))).rejects.toMatchObject({
        code: FTMS_ERROR_CODE.commandDesynchronized,
      });
      const start = expect(queue.execute(startCommand())).rejects.toMatchObject({
        code: FTMS_ERROR_CODE.invalidState,
      });
      await vi.advanceTimersByTimeAsync(10);
      await Promise.all([first, retry, start]);
      expect(phases).toEqual(["queued", "sent", "cancelled"]);
      expect(transport.commandHistory).toEqual([0x05]);
      await vi.advanceTimersByTimeAsync(90);
      expect(responses).not.toHaveBeenCalled();
    } finally {
      queue.close();
      await transport.disconnect();
      vi.useRealTimers();
    }
  });

  it("skips a write interrupted by an event subscriber and allows a subsequent Stop", async () => {
    const transport = new MockFtmsTransport();
    await transport.connect();
    const queue = new ControlPointQueue(transport, 100);
    await queue.open();
    queue.commandEvents.subscribe((event) => {
      if (event.phase === "sent" && event.opcode === 0x05) queue.interrupt(new Error("paused"));
    });
    await expect(queue.execute(targetPowerCommand(100))).rejects.toThrow("paused");
    await queue.execute(stopCommand(), { priority: "safety" });
    expect(transport.commandHistory).toEqual([0x08]);
    queue.close();
    await transport.disconnect();
  });

  it("reports malformed indications instead of silently dropping them", async () => {
    const transport = new MockFtmsTransport();
    await transport.connect();
    const queue = new ControlPointQueue(transport, 100);
    await queue.open();
    const errors: Error[] = [];
    queue.errors.subscribe((error) => errors.push(error));

    transport.emitNotification(FTMS_UUIDS.controlPoint, Uint8Array.of(0x80, 0x05));

    expect(errors).toHaveLength(1);
    expect(errors[0]).toBeInstanceOf(FtmsProtocolError);
    queue.close();
    await transport.disconnect();
  });

  it("rejects empty commands and commands sent after close with stable codes", async () => {
    const transport = new MockFtmsTransport();
    await transport.connect();
    const queue = new ControlPointQueue(transport, 100);
    await queue.open();

    await expect(queue.execute(new Uint8Array())).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.invalidPacket,
    });
    queue.close("test closed");
    await expect(queue.execute(targetPowerCommand(100))).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.operationClosed,
    });
    await transport.disconnect();
  });

  it("rejects an in-flight command immediately when closed", async () => {
    const transport = new MockFtmsTransport({ controlResponseDelayMs: 100 });
    await transport.connect();
    const queue = new ControlPointQueue(transport, 500);
    await queue.open();
    const command = queue.execute(targetPowerCommand(100));
    await Promise.resolve();

    queue.close("connection lost");

    await expect(command).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.operationClosed,
      message: "connection lost",
    });
    await transport.disconnect();
  });

  it("normalizes write failures and cancels a queued Start", async () => {
    const transport = new RejectingWriteTransport();
    await transport.connect();
    const queue = new ControlPointQueue(transport, 100);
    await queue.open();

    const write = vi.spyOn(transport, "write");
    const failed = expect(queue.execute(targetPowerCommand(100))).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.transportFailure,
    });
    const start = expect(queue.execute(startCommand())).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.invalidState,
    });
    await Promise.all([failed, start]);
    expect(write).toHaveBeenCalledOnce();

    queue.close();
    await transport.disconnect();
  });

  it("normalizes subscription failures and remains closed", async () => {
    const transport = new RejectingSubscribeTransport();
    await transport.connect();
    const queue = new ControlPointQueue(transport, 100);

    await expect(queue.open()).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.transportFailure,
    });
    await expect(queue.execute(targetPowerCommand(100))).rejects.toMatchObject({
      code: FTMS_ERROR_CODE.operationClosed,
    });
    await transport.disconnect();
  });

  it("coalesces queued setpoints and reports the superseded command", async () => {
    vi.useFakeTimers();
    try {
      const transport = new MockFtmsTransport({ controlResponseDelayMs: 25 });
      await transport.connect();
      const queue = new ControlPointQueue(transport, 100);
      await queue.open();

      const active = queue.execute(targetPowerCommand(100), { coalesceKey: "setpoint" });
      await vi.advanceTimersByTimeAsync(0);
      const stale = queue.execute(targetPowerCommand(110), { coalesceKey: "setpoint" });
      const latest = queue.execute(targetPowerCommand(120), { coalesceKey: "setpoint" });

      await expect(stale).rejects.toMatchObject({
        code: FTMS_ERROR_CODE.commandSuperseded,
      });
      await vi.advanceTimersByTimeAsync(25);
      await active;
      expect(transport.commandHistory).toEqual([0x05, 0x05]);
      await vi.advanceTimersByTimeAsync(25);
      await latest;
      queue.close();
      await transport.disconnect();
    } finally {
      vi.useRealTimers();
    }
  });

  it("prioritizes stop and cancels queued setpoints", async () => {
    vi.useFakeTimers();
    try {
      const transport = new MockFtmsTransport({ controlResponseDelayMs: 25 });
      await transport.connect();
      const queue = new ControlPointQueue(transport, 100);
      await queue.open();

      const active = queue.execute(targetPowerCommand(100), { coalesceKey: "setpoint" });
      await vi.advanceTimersByTimeAsync(0);
      const stale = queue.execute(targetPowerCommand(110), { coalesceKey: "setpoint" });
      const stop = queue.execute(stopCommand(), {
        cancelQueuedKeys: ["setpoint"],
        priority: "safety",
      });

      await expect(stale).rejects.toMatchObject({
        code: FTMS_ERROR_CODE.commandSuperseded,
      });
      await vi.advanceTimersByTimeAsync(25);
      await active;
      expect(transport.commandHistory).toEqual([0x05, 0x08]);
      await vi.advanceTimersByTimeAsync(25);
      await stop;
      expect(transport.commandHistory).toEqual([0x05, 0x08]);
      queue.close();
      await transport.disconnect();
    } finally {
      vi.useRealTimers();
    }
  });

  it("moves a safety command ahead of normal queued commands", async () => {
    vi.useFakeTimers();
    try {
      const transport = new MockFtmsTransport({ controlResponseDelayMs: 25 });
      await transport.connect();
      const queue = new ControlPointQueue(transport, 100);
      await queue.open();

      const active = queue.execute(targetPowerCommand(100));
      await vi.advanceTimersByTimeAsync(0);
      const normal = queue.execute(targetPowerCommand(110));
      const stop = queue.execute(stopCommand(), { priority: "safety" });

      await vi.advanceTimersByTimeAsync(25);
      await active;
      expect(transport.commandHistory).toEqual([0x05, 0x08]);
      await vi.advanceTimersByTimeAsync(25);
      await stop;
      expect(transport.commandHistory).toEqual([0x05, 0x08, 0x05]);
      await vi.advanceTimersByTimeAsync(25);
      await normal;
      queue.close();
      await transport.disconnect();
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(["normal", "safety"] as const)(
    "rejects a queued %s opcode when an earlier matching command times out",
    async (priority) => {
      vi.useFakeTimers();
      try {
        const transport = new MockFtmsTransport({ controlResponseDelayMs: 100 });
        await transport.connect();
        const queue = new ControlPointQueue(transport, 10);
        await queue.open();

        const command = priority === "safety" ? stopCommand() : targetPowerCommand(100);
        const active = queue.execute(command, { priority });
        const queued = queue.execute(command, { priority });
        const activeRejection = expect(active).rejects.toMatchObject({
          code: FTMS_ERROR_CODE.commandTimeout,
        });
        const queuedRejection = expect(queued).rejects.toMatchObject({
          code: FTMS_ERROR_CODE.commandDesynchronized,
        });

        await vi.advanceTimersByTimeAsync(10);
        await Promise.all([activeRejection, queuedRejection]);
        queue.close();
        await vi.runOnlyPendingTimersAsync();
        await transport.disconnect();
      } finally {
        vi.useRealTimers();
      }
    },
  );
});
