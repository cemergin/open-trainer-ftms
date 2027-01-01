import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { MockFtmsTransport } from "@open-trainer/ftms/testing";
import { createTrainer } from "@open-trainer/ftms/transport";
import type { Trainer } from "../src/services";
import { LabControls } from "../src/lab-diagnostics";
import { checkPlan, LabCheckRun, moving } from "../src/lab-checks";

let trainer: Trainer;
let source: MockFtmsTransport;
let desk: LabControls;
beforeEach(async () => {
  vi.useFakeTimers();
  source = new MockFtmsTransport({ supportsTargetCadence: true });
  trainer = createTrainer(source);
  desk = new LabControls(trainer, true);
  await trainer.connect();
});
afterEach(async () => {
  await trainer.disconnect();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("previews commands, checks live fields and stops after all advertised targets", async () => {
  const run = new LabCheckRun(desk, vi.fn());
  expect(source.commandHistory).toEqual([]);
  const result = run.run(false);
  expect(desk.targetsBlocked).toBe(true);
  await expect(desk.runTarget(() => trainer.setTargetPower(100))).rejects.toThrow("pending");
  await vi.advanceTimersByTimeAsync(2500);
  await expect(result).resolves.toBe(true);
  expect(source.commandHistory).toEqual([0, 5, 7, 8, 7, 4, 17, 20, 8]);
  expect(run.checks.every((c) => c.result === "Accepted")).toBe(true);
  expect(run.packets).toBeGreaterThan(1);
  expect([...run.seen]).toEqual(["power", "cadence", "speed", "resistance"]);
  expect(run.stop.result).toBe("Accepted");
  expect(trainer.activity.current).toBe("idle");
  expect(desk.busy).toBe(false);
});

it("treats power alone as activity even without cadence and speed", () => {
  expect(moving({ timestamp: 0, instantaneousPowerWatts: 12 })).toBe(true);
  expect(moving({ timestamp: 1, instantaneousPowerWatts: 0 })).toBe(false);
});

it("rejects physical checks without consent and cancels as soon as motion is observed", async () => {
  const run = new LabCheckRun(new LabControls(trainer, false), vi.fn());
  await expect(run.run(false)).rejects.toThrow("unoccupied");
  expect(source.commandHistory).toEqual([]);
  const checking = run.run(true);
  await vi.advanceTimersByTimeAsync(500);
  await expect(checking).resolves.toBe(false);
  expect(source.commandHistory).toEqual([0, 5, 7, 8]);
  expect(run.status).toContain("Motion detected");
});

it("skips high lower limits, missing ranges and unadvertised targets", async () => {
  const caps = trainer.capabilities.current;
  if (!caps) throw new Error("No capabilities");
  const high = { minimum: 120, maximum: 500, increment: 10 };
  const limited = {
    ...trainer,
    capabilities: {
      ...trainer.capabilities,
      current: { ...caps, powerRange: high, resistanceRange: high, supportsTargetCadence: false },
    },
  };
  const plan = checkPlan(limited);
  expect(plan.filter((c) => c.result === "Skipped").map((c) => c.label)).toEqual([
    "ERG",
    "Resistance",
    "Cadence",
  ]);
  expect(plan.filter((c) => c.send).map((c) => c.label)).toEqual([
    "Control",
    "Terrain",
    "Start",
    "Pause",
    "Resume",
  ]);
  limited.capabilities.current.supportsSimulation = false;
  const run = new LabCheckRun(new LabControls(limited, true), vi.fn());
  await expect(run.run(false)).rejects.toThrow("low target");
  expect(source.commandHistory).toEqual([]);
});

it("does not restart after Stop during the telemetry window", async () => {
  await trainer.acquireControl();
  const run = new LabCheckRun(desk, vi.fn());
  const checking = run.run(false);
  await vi.advanceTimersByTimeAsync(600);
  run.cancel();
  run.cancel();
  await expect(checking).resolves.toBe(false);
  expect(source.commandHistory).toEqual([0, 5, 7, 8]);
  expect(run.checks.find((c) => c.label === "Control")?.detail).toBe("Already owned");
  expect(run.checks.find((c) => c.label === "Resume")?.result).toBe("Not run");
});

it("fails closed on missing live data instead of counting the previous sample", async () => {
  await vi.advanceTimersByTimeAsync(500);
  expect(trainer.telemetry.current).not.toBeNull();
  // Stop only the simulator's periodic notifications before issuing the check.
  vi.clearAllTimers();
  const run = new LabCheckRun(desk, vi.fn());
  const checking = expect(run.run(false)).rejects.toThrow("No fresh");
  await vi.advanceTimersByTimeAsync(2500);
  await checking;
  expect(run.packets).toBe(0);
  expect(run.stop.result).toBe("Accepted");
  expect(source.commandHistory).toEqual([0, 5, 7, 8]);
});

it("never reports release after an unconfirmed stop", async () => {
  vi.spyOn(trainer, "stop").mockRejectedValue(new Error("Failed"));
  const run = new LabCheckRun(desk, vi.fn());
  const checking = expect(run.run(false)).rejects.toThrow("release is unknown");
  await vi.advanceTimersByTimeAsync(2500);
  await checking;
  expect(run.stop.result).toBe("Failed");
});

it("does not start when the low target fails", async () => {
  vi.spyOn(trainer, "setTargetPower").mockRejectedValue(new Error("Rejected"));
  const run = new LabCheckRun(desk, vi.fn());
  await expect(run.run(false)).rejects.toThrow("Rejected");
  expect(source.commandHistory).toEqual([0, 8]);
  expect(run.checks.find((c) => c.label === "ERG")?.result).toBe("Failed");
  expect(run.stop.result).toBe("Accepted");
});

it("cancels a pending acquisition without issuing a target after Stop", async () => {
  const run = new LabCheckRun(desk, vi.fn());
  const result = run.run(false);
  run.cancel();
  await expect(result).resolves.toBe(false);
  expect(source.commandHistory).toEqual([0, 8]);
  expect(run.checks.find((c) => c.label === "Start")?.result).toBe("Not run");
});

it("never starts or requests Stop without control after rejection", async () => {
  vi.spyOn(trainer, "acquireControl").mockRejectedValue(new Error("Denied"));
  const run = new LabCheckRun(desk, vi.fn());
  await expect(run.run(false)).rejects.toThrow("Denied");
  expect(source.commandHistory).toEqual([]);
  expect(run.stop.result).toBe("Not run");
});

it("does not continue a test after the trainer is stopped externally", async () => {
  const run = new LabCheckRun(desk, vi.fn());
  const checking = expect(run.run(false)).rejects.toThrow("Unexpected trainer activity");
  await vi.advanceTimersByTimeAsync(500);
  source.emitNotification(0x2ada, Uint8Array.of(0x03));
  await vi.advanceTimersByTimeAsync(1800);
  await checking;
  expect(source.commandHistory).toEqual([0, 5, 7, 8]);
});
