import type { LabControls } from "./lab-diagnostics";
import { resistanceTarget, supportsMode } from "./ride-control";
import type { Trainer, TrainerCapabilities, TrainerTelemetry } from "./services";
import { trainerWatts } from "./workout";

type Result = "Ready" | "Skipped" | "Sending" | "Accepted" | "Failed" | "Cancelled" | "Not run";
interface Check {
  label: string;
  detail: string;
  result: Result;
  elapsedMs?: number;
  send?: () => Promise<unknown>;
}

function lowTargets(trainer: Trainer, caps: TrainerCapabilities): Check[] {
  // Never substitute an arbitrary load when the device omits its range.
  const watts =
    supportsMode(caps, "erg") && caps.powerRange ? trainerWatts(25, caps.powerRange) : null;
  const level =
    supportsMode(caps, "resistance") && caps.resistanceRange
      ? resistanceTarget(0, caps.resistanceRange)
      : null;
  const skipped = (label: string, supported: boolean): Check => ({
    label,
    result: "Skipped",
    detail: supported ? "No suitable low range" : "Not advertised",
  });
  return [
    watts !== null && watts > 0 && watts <= 50
      ? {
          label: "ERG",
          detail: `${watts} W`,
          result: "Ready",
          send: () => trainer.setTargetPower(watts),
        }
      : skipped("ERG", caps.supportsPowerTarget),
    level !== null && level >= 0 && level <= 1
      ? {
          label: "Resistance",
          detail: `Level ${level}`,
          result: "Ready",
          send: () => trainer.setResistanceLevel(level),
        }
      : skipped("Resistance", caps.supportsResistanceTarget),
    caps.supportsSimulation
      ? {
          label: "Terrain",
          detail: "0% grade",
          result: "Ready",
          send: () => trainer.setSimulation({ gradePercent: 0 }),
        }
      : skipped("Terrain", false),
  ];
}

export function checkPlan(trainer: Trainer): Check[] {
  const caps = trainer.capabilities.current;
  if (!caps) return [];
  const targets = lowTargets(trainer, caps);
  const first = targets.findIndex((target) => target.send);
  if (first < 0) return targets;
  targets.splice(
    first + 1,
    0,
    {
      label: "Start",
      detail: "Low target set first",
      result: "Ready",
      send: () => trainer.start(),
    },
    { label: "Pause", detail: "After sampling", result: "Ready", send: () => trainer.pause() },
    { label: "Resume", detail: "Same target", result: "Ready", send: () => trainer.start() },
  );
  return [
    {
      label: "Control",
      detail: "Take control",
      result: "Ready",
      send: () => trainer.acquireControl(),
    },
    ...targets,
    caps.supportsTargetCadence
      ? {
          label: "Cadence",
          detail: "60 rpm",
          result: "Ready",
          send: () => trainer.setTargetCadence(60),
        }
      : { label: "Cadence", detail: "Not advertised", result: "Skipped" },
  ];
}

const fields = {
  instantaneousPowerWatts: "power",
  instantaneousCadenceRpm: "cadence",
  instantaneousSpeedKph: "speed",
  resistanceLevel: "resistance",
} as const;

export function moving(sample: TrainerTelemetry | null): boolean {
  return (
    (sample?.instantaneousPowerWatts ?? 0) > 0 ||
    (sample?.instantaneousCadenceRpm ?? 0) > 0 ||
    (sample?.instantaneousSpeedKph ?? 0) > 0
  );
}

/** One connection and one exclusive LabControls action. Stop always bypasses the normal action lock. */
export class LabCheckRun {
  readonly checks: Check[];
  readonly stop: Check = {
    label: "Stop",
    detail: "Always attempted after control",
    result: "Ready",
  };
  readonly seen = new Set<string>();
  packets = 0;
  status = "Checking…";
  #stopping?: Promise<void>;
  #cancelled = false;
  #missingTelemetry = false;
  #owned = false;
  #cancelReason = "Checks cancelled";
  #endSample: (() => void) | undefined;
  readonly #trainer: Trainer;

  constructor(
    private readonly desk: LabControls,
    private readonly repaint: () => void,
  ) {
    this.#trainer = desk.trainer;
    this.checks = checkPlan(this.#trainer);
  }

  async run(confirmed: boolean): Promise<boolean> {
    const trainer = this.#trainer;
    if (!this.desk.simulator && (!confirmed || moving(trainer.telemetry.current)))
      throw new Error("Confirm that the bicycle is unoccupied and stationary.");
    if (trainer.activity.current !== "idle" || !this.checks.some((row) => row.send))
      throw new Error("Checks require an idle trainer with an available low target.");
    await this.desk.run(() => this.#execute());
    return !this.#cancelled;
  }

  cancel(reason = "Checks cancelled"): void {
    if (this.#cancelled || this.#stopping) return;
    this.#cancelReason = reason;
    this.#cancelled = true;
    this.#endSample?.();
    // The trainer queue prioritizes Stop over any outstanding target.
    void this.#stopOnce();
  }

  #stopOnce(): Promise<void> {
    this.#stopping ??= this.#command(this.stop, () => this.desk.stop()).catch(() => {
      this.status =
        "Stop unconfirmed. Resistance release is unknown. Follow the trainer’s stop procedure.";
    });
    return this.#stopping;
  }

  async #command(check: Check, send: () => Promise<unknown>): Promise<void> {
    check.result = "Sending";
    this.repaint();
    const start = performance.now();
    try {
      await send();
      check.result = "Accepted";
    } catch (error) {
      check.result = this.#cancelled && check !== this.stop ? "Cancelled" : "Failed";
      throw error;
    } finally {
      check.elapsedMs = Math.round(performance.now() - start);
      this.repaint();
    }
  }

  async #sample(): Promise<void> {
    if (this.#cancelled) return;
    this.status = "Listening for fresh telemetry…";
    this.repaint();
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 2000);
      this.#endSample = () => {
        clearTimeout(timer);
        resolve();
      };
    });
    this.#endSample = undefined;
    if (this.#stopping) return;
    if (!this.packets) {
      this.#missingTelemetry = true;
      throw new Error("No fresh trainer telemetry after Start.");
    }
    if (this.#trainer.activity.current !== "running")
      throw new Error("Unexpected trainer activity change.");
  }

  async #sequence(): Promise<void> {
    const trainer = this.#trainer;
    let expected: Trainer["activity"]["current"] = "idle";
    for (const row of this.checks) {
      if (this.#cancelled) return;
      if (!row.send) continue;
      if (trainer.connection.current !== "ready" || trainer.activity.current !== expected)
        throw new Error("Connection or activity changed unexpectedly. Checks stopped.");
      if (row.label === "Control" && trainer.control.current === "owned") {
        row.result = "Skipped";
        row.detail = "Already owned";
        continue;
      }
      if (row.label !== "Control" && trainer.control.current !== "owned")
        throw new Error("Trainer control lost during checks.");
      this.status = `Checking ${row.label}…`;
      await this.#command(row, row.send);
      if (row.label === "Control") this.#owned = true;
      if (row.label === "Start") await this.#sample();
      if (row.label === "Start" || row.label === "Resume") expected = "running";
      if (row.label === "Pause") expected = "paused";
    }
  }

  #observe(sample: TrainerTelemetry | null): void {
    if (!sample) return;
    if (!this.desk.simulator && moving(sample)) this.cancel("Motion detected. Checks cancelled");
    if (!this.#endSample) return;
    this.packets++;
    for (const field of Object.keys(fields) as (keyof typeof fields)[])
      if (sample[field] !== undefined) this.seen.add(fields[field]);
  }

  async #execute(): Promise<void> {
    this.#owned = this.#trainer.control.current === "owned";
    const unsubscribe = this.#trainer.telemetry.subscribe((sample) => this.#observe(sample));
    let failure: Error | undefined;
    try {
      await this.#sequence();
    } catch (error) {
      failure =
        error instanceof Error ? error : new Error("Trainer command failed.", { cause: error });
    } finally {
      unsubscribe();
      for (const row of this.checks) if (row.result === "Ready") row.result = "Not run";
      if (this.#stopping || this.#owned) await this.#stopOnce();
      else this.stop.result = "Not run";
    }
    if (this.stop.result === "Failed") throw new Error(this.status, { cause: failure });
    if (this.stop.result === "Not run")
      this.status = "Checks interrupted before control was acquired.";
    else if (this.#cancelled) this.status = `${this.#cancelReason}. Stop accepted.`;
    else if (failure)
      this.status = this.#missingTelemetry
        ? "No fresh telemetry after Start. Stop accepted."
        : "Sequence interrupted. Stop accepted.";
    else this.status = "Sequence complete. Stop accepted.";
    this.repaint();
    if (failure && !this.#cancelled) throw failure;
  }
}
