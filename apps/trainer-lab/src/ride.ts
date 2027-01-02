import type {
  MachineStatus,
  RideTelemetry,
  Trainer,
  TrainerTelemetry,
  Unsubscribe,
  SensorSourceSnapshot,
} from "./services";
import {
  supportsMode,
  resistanceTarget,
  terrainTarget,
  type RideControlMode,
  type RideOptions,
} from "./ride-control";
import { EffortGrace, type ErgState, validEffort } from "./effort";
import { inTestWindow } from "./ftp-test";
import { extendWithSpin } from "./ride-plan";
import { ErgTransition, type ErgReading } from "./erg-transition";
import { findRoute } from "./routes";
import { currentStep, trainerWatts, type Workout } from "./workout";
import {
  INTENSITY_STEP,
  MAX_INTENSITY,
  MIN_INTENSITY,
  validWorkoutIntensity,
  workoutTarget,
} from "./workout-intensity";
import { validWorkoutCadence, validWorkoutPower, WORKOUT_LIMITS } from "./workout-profile";
import { PedalPause, RideSignal, SIGNAL_WINDOW_MS } from "./ride-signal";

export type RideStatus =
  "ready" | "starting" | "riding" | "paused" | "stopping" | "finished" | "interrupted";
export interface RideSample {
  seconds: number;
  watts: number | null;
  cadence: number | null;
  speed: number | null;
  /** Trainer-acknowledged target. */
  target: number;
  plannedTarget?: number;
  ergState?: ErgState;
  signalBreak?: boolean;
  intervalIndex?: number;
  intervalName?: string;
  heartRate?: number | null;
  distanceKm?: number;
  grade?: number;
  resistance?: number;
}
export interface RideRecord {
  version: 1;
  startedAt: string;
  name: string;
  simulator: boolean;
  seconds: number;
  distanceKm: number;
  averagePower: number | null;
  workKj: number;
  measuredSeconds?: number;
  completed: boolean;
  openEnded?: boolean;
  samples: RideSample[];
  plan?: Workout;
  effortRating?: number;
  testInterrupted?: boolean;
  ftpAtStart?: number | null;
  plannedSlot?: string;
  controlMode?: RideControlMode;
  routeId?: string;
  workoutElapsed?: number;
  controlTarget?: number;
  intensity?: number;
  referenceWatts?: number;
  sourceChanges?: { seconds: number; sources: SensorSourceSnapshot }[];
}

export class Ride {
  status: RideStatus = "ready";
  workout: Workout | undefined;
  elapsed = 0;
  workoutElapsed = 0;
  controlMode: RideControlMode = "erg";
  routeId: string | undefined;
  controlTarget = 0;
  resistance = 5;
  target = 0;
  adjustment = 0;
  intensity = 100;
  error = "";
  distanceKm = 0;
  workKj = 0;
  readonly samples: RideSample[] = [];
  startedAt = "";
  readonly #sourceChanges: { seconds: number; sources: SensorSourceSnapshot }[] = [];
  #sourceKey = "";
  #measuredSeconds = 0;
  #lastTick = 0;
  #lastTelemetry = -Infinity;
  #packets = 0;
  #gaps = 0;

  readonly #erg = new ErgTransition();
  readonly #grace = new EffortGrace();
  #settling = false;
  #lastSample = -1;
  #signalBreak = false;
  readonly #pedalPause = new PedalPause();
  readonly #signal = new RideSignal();
  #resumedAt = 0;
  #suspensionDetected = false;
  #restoredPaused = false;
  #testInterrupted = false;
  #ftpAtStart: number | null | undefined;
  #plannedSlot: string | undefined;
  #epoch = 0;
  #pending: Promise<void> | undefined;
  readonly #subscriptions: Unsubscribe[];

  constructor(
    readonly trainer: Trainer,
    readonly simulator: boolean,
    private readonly now = () => Date.now(),
    private readonly resolveTelemetry: (value: TrainerTelemetry) => RideTelemetry = (value) =>
      value,
    private readonly sourceSnapshot?: () => SensorSourceSnapshot,
  ) {
    this.#subscriptions = [
      trainer.telemetry.subscribe((value) => {
        if (value) {
          const at = this.now();
          if (this.#packets && at - this.#lastTelemetry > SIGNAL_WINDOW_MS) this.#gaps++;
          this.#packets++;
          this.#lastTelemetry = at;
          this.#signal.receive(value, this.#lastTelemetry);
        } else this.#signal.reset();
      }),
      trainer.connection.subscribe((state) => {
        if (state !== "ready" && this.active)
          this.#interrupt(
            "Trainer disconnected. Resistance release could not be confirmed. Check the trainer before reconnecting.",
          );
      }),
      trainer.control.subscribe((state) => {
        if (state === "revoked" && this.active)
          this.#interrupt("Trainer control was lost. Close other trainer apps and reconnect.");
      }),
      trainer.machineStatusEvents.subscribe((event) => this.#handleMachineStatus(event)),
    ];
  }

  #handleMachineStatus(event: MachineStatus): void {
    if (!this.active) return;
    if (event.kind === "reset") {
      this.#interrupt("Trainer reset. Disconnect and reconnect before riding again.");
    } else if (event.kind === "stopped-by-safety-key") {
      this.#interrupt("Trainer safety stop. Check the trainer before reconnecting.");
    } else if (event.kind === "stopped-or-paused-by-user" && this.status !== "stopping") {
      if (event.decodedParameters?.control !== "pause") {
        this.#interrupt("Trainer stopped. Disconnect and reconnect before riding again.");
      } else if (this.status !== "paused") {
        // Invalidate pending Start or target acknowledgements without echoing Pause.
        ++this.#epoch;
        this.status = "paused";
        this.error = "Paused at the trainer. Choose Resume ride when ready.";
      }
    }
  }

  get plannedTarget(): number {
    return this.controlMode === "erg" ? this.#desiredTarget() : 0;
  }
  get ergState(): ErgState | undefined {
    return this.#stateFor(this.plannedTarget);
  }
  #stateFor(planned: number): ErgState | undefined {
    if (this.controlMode !== "erg") return;
    if (planned !== this.target) return this.#erg.state ?? "building";
    return this.#settling ? "settling" : undefined;
  }
  get ergGuidance(): string {
    return this.status === "riding" ? this.#erg.guidance : "";
  }
  get busy(): boolean {
    return this.#pending !== undefined;
  }
  get active(): boolean {
    return ["starting", "riding", "paused", "stopping"].includes(this.status);
  }
  get autoPauseSeconds(): number | null {
    return this.status === "riding" ? this.#pedalPause.countdown : null;
  }
  get testPauseInvalidatesResult(): boolean {
    return (
      this.workout?.sessionId === "ftp-test" &&
      (this.#testInterrupted || inTestWindow(this.workoutElapsed))
    );
  }
  get powerSignalBreak(): boolean {
    return this.#signalBreak;
  }
  get measuredSeconds(): number {
    return this.#measuredSeconds;
  }

  get averagePower(): number | null {
    return this.#measuredSeconds > 0
      ? Math.round((this.workKj * 1000) / this.#measuredSeconds)
      : null;
  }
  // Identify the raw observation by its own arrival time. A speed, power or
  // heart-rate packet must never refresh a selected cadence reading.
  get #controlReading(): ErgReading | undefined {
    const data = this.telemetry;
    const sources = this.sourceSnapshot?.();
    const now = this.now();
    const rpm = data?.instantaneousCadenceRpm;
    const external = sources?.cadence.source === "external" || data?.cadenceAt !== undefined;
    if (
      external ||
      rpm !== undefined ||
      (sources?.cadence.source !== "none" &&
        this.#signal.cadenceAt !== undefined &&
        now - this.#signal.cadenceAt > SIGNAL_WINDOW_MS)
    )
      this.#erg.observeCadence();
    if (
      !data ||
      this.#lastTelemetry <= this.#resumedAt ||
      now - this.#lastTelemetry > SIGNAL_WINDOW_MS
    )
      return;
    const cadence = rpm !== undefined;
    const at = cadence
      ? external
        ? data.cadenceAt
        : this.#signal.cadenceAt
      : sources?.power.source === "external"
        ? data.powerAt
        : (data.powerAt ?? this.#signal.powerAt);
    if (at === undefined || at <= this.#resumedAt || at > now || now - at > SIGNAL_WINDOW_MS)
      return;
    return {
      at,
      source: JSON.stringify((cadence ? sources?.cadence : sources?.power) ?? "trainer"),
      rpm,
      watts: data.instantaneousPowerWatts,
    };
  }

  get signal(): {
    packets: number;
    gaps: number;
    age: number | null;
    power: number | null;
    cadence: number | null;
  } {
    const now = this.now();
    const age = (time?: number): number | null =>
      time === undefined || !Number.isFinite(time) ? null : Math.max(0, now - time);
    return {
      packets: this.#packets,
      gaps: this.#gaps,
      age: age(this.#lastTelemetry),
      power: age(this.#signal.powerAt),
      cadence: age(this.#signal.cadenceAt),
    };
  }

  get telemetry(): RideTelemetry | null {
    const packet = this.trainer.telemetry.current;
    const now = this.now();
    if (!packet || now - this.#lastTelemetry > 5000) return null;
    const reading = this.resolveTelemetry(this.#signal.readings(now, packet));
    if (
      this.workout?.sessionId === "ftp-test" &&
      reading.powerAt !== undefined &&
      (!Number.isFinite(reading.powerAt) ||
        now < reading.powerAt ||
        now - reading.powerAt > SIGNAL_WINDOW_MS)
    ) {
      const fresh = { ...reading };
      delete fresh.instantaneousPowerWatts;
      return fresh;
    }
    return reading;
  }

  restore(workout: Workout, record: RideRecord, adjustment = 0): void {
    if (this.status !== "ready" || this.busy)
      throw new Error("Only a new ride can restore a checkpoint.");
    if (workout.sessionId === "ftp-test" && record.controlMode !== "resistance")
      throw new Error("The FTP test needs resistance control.");
    const measuredSeconds = checkpointMeasuredSeconds(workout, record, this.simulator, adjustment);
    if (
      record.controlMode === "resistance" &&
      !supportsMode(this.trainer.capabilities.current, "resistance")
    )
      throw new Error("This trainer cannot resume the saved resistance level.");
    const intensity = record.intensity ?? 100;
    const target =
      (record.controlMode ?? "erg") === "erg"
        ? workoutTarget(
            currentStep(workout, record.workoutElapsed ?? record.seconds).step.watts,
            intensity,
            adjustment,
            this.trainer.capabilities.current?.powerRange,
          )
        : 0;
    this.workout = workout;
    this.startedAt = record.startedAt;
    this.elapsed = record.seconds;
    this.workoutElapsed = record.workoutElapsed ?? record.seconds;
    this.controlMode = record.controlMode ?? "erg";
    this.routeId = record.routeId;
    this.resistance = record.controlMode === "resistance" ? (record.controlTarget ?? 5) : 5;
    this.distanceKm = record.distanceKm;
    this.workKj = record.workKj;
    this.#measuredSeconds = measuredSeconds;
    for (const sample of record.samples) {
      if (sample.cadence !== null) this.#erg.observeCadence();
      this.samples.push({ ...sample });
    }
    for (const change of record.sourceChanges ?? []) this.#sourceChanges.push(change);
    this.#sourceKey = JSON.stringify(this.#sourceChanges.at(-1)?.sources ?? null);
    this.#lastSample = Math.floor(this.samples.at(-1)?.seconds ?? -1);
    this.adjustment = adjustment;
    this.intensity = intensity;
    this.target = this.controlMode === "erg" ? target : 0;
    this.controlTarget = this.#desiredTarget();
    this.#restoredPaused = true;
    this.#ftpAtStart = record.ftpAtStart;
    this.#plannedSlot = record.plannedSlot;
    this.#testInterrupted = Boolean(record.testInterrupted) || this.testPauseInvalidatesResult;
    this.status = "paused";
    this.error = "Ride recovered and paused. Resume when you are ready to pedal.";
  }

  async start(workout: Workout, options: RideOptions = {}): Promise<void> {
    if (this.status !== "ready" || this.busy) return;
    const controlMode = options.controlMode ?? "erg";
    if (workout.sessionId === "ftp-test" && controlMode !== "resistance") {
      this.error = "The self-paced FTP test needs resistance control.";
      return;
    }
    if (!supportsMode(this.trainer.capabilities.current, controlMode)) {
      this.error = `This trainer does not support ${controlMode === "erg" ? "ERG" : controlMode} control. Choose an available ride mode.`;
      return;
    }
    this.#ftpAtStart = options.ftpAtStart ?? null;
    this.#plannedSlot = options.plannedSlot;
    this.controlMode = controlMode;
    this.routeId = controlMode === "terrain" ? findRoute(options.routeId).id : undefined;
    if (controlMode === "resistance")
      this.resistance = resistanceTarget(
        options.resistance ?? 5,
        this.trainer.capabilities.current?.resistanceRange,
      );
    this.workout = workout;
    this.startedAt = new Date().toISOString();
    this.status = "starting";
    await this.#operate(async (epoch) => {
      await this.trainer.acquireControl();
      if (epoch !== this.#epoch) return;
      await this.#sendTarget(epoch, this.#initialTarget(false));
      if (epoch !== this.#epoch) return;
      await this.trainer.start();
      if (epoch !== this.#epoch) return;
      this.#resumeClock();
    });
  }

  async resume(): Promise<void> {
    if (this.status !== "paused" || this.busy) return;
    if (!supportsMode(this.trainer.capabilities.current, this.controlMode)) {
      this.error = `This trainer does not support the recovered ${this.controlMode} ride.`;
      return;
    }
    this.#restoredPaused = false;
    this.#testInterrupted ||= this.testPauseInvalidatesResult;
    this.status = "starting";
    await this.#operate(async (epoch) => {
      if (this.trainer.control.current !== "owned") await this.trainer.acquireControl();
      if (epoch !== this.#epoch) return;
      await this.#sendTarget(epoch, this.#initialTarget(true));
      if (epoch !== this.#epoch) return;
      await this.trainer.start();
      if (epoch === this.#epoch) this.#resumeClock();
    });
  }

  async pause(reason = ""): Promise<void> {
    if (this.status !== "riding") return;
    ++this.#epoch;
    this.status = "paused";
    await this.#operate(async (epoch) => {
      await this.trainer.pause();
      if (epoch === this.#epoch) this.error = reason;
    });
  }

  async finish(): Promise<void> {
    if (!this.active || this.status === "stopping") return;
    const epoch = ++this.#epoch;
    this.status = "stopping";
    try {
      // Once we own control, enqueue Stop immediately. The FTMS queue can cancel
      // writes still waiting for Bluetooth and serialize those already dispatched.
      if (this.#restoredPaused && this.trainer.control.current === "unavailable")
        await this.trainer.acquireControl();
      else if (this.trainer.control.current === "requesting") await this.#pending;
      if (epoch !== this.#epoch) return;
      if (this.trainer.control.current !== "owned")
        throw new Error("Trainer control is unavailable.");
      await this.#stopHardware();
      if (epoch === this.#epoch) this.status = "finished";
    } catch (error) {
      if (epoch === this.#epoch)
        this.#interrupt(
          `Ride ended, but resistance release was not confirmed. ${message(error)} Reconnect before riding again.`,
        );
    }
  }

  async adjust(watts: number): Promise<void> {
    if (
      !this.workout ||
      !["riding", "paused"].includes(this.status) ||
      this.busy ||
      !Number.isFinite(watts)
    )
      return;
    if (this.controlMode !== "erg") {
      if (this.controlMode === "terrain")
        this.adjustment = Math.max(-5, Math.min(5, this.adjustment + Math.sign(watts) * 0.5));
      else
        this.resistance = resistanceTarget(
          this.resistance +
            Math.sign(watts) *
              Math.max(1, this.trainer.capabilities.current?.resistanceRange?.increment ?? 1),
          this.trainer.capabilities.current?.resistanceRange,
        );
      await this.#applyAdjustment();
      return;
    }
    const base = currentStep(this.workout, this.workoutElapsed).step.watts;
    const range = this.trainer.capabilities.current?.powerRange;
    const change = Math.sign(watts) * Math.max(Math.abs(watts), range?.increment ?? 1);
    this.adjustment =
      (trainerWatts(this.plannedTarget + change, range) * 100) / this.intensity - base;
    await this.#applyAdjustment();
  }

  async adjustIntensity(delta: number): Promise<void> {
    if (
      !this.workout ||
      this.controlMode !== "erg" ||
      !["riding", "paused"].includes(this.status) ||
      this.busy ||
      !Number.isFinite(delta)
    )
      return;
    const intensity = Math.max(
      MIN_INTENSITY,
      Math.min(
        MAX_INTENSITY,
        Math.round((this.intensity + delta) / INTENSITY_STEP) * INTENSITY_STEP,
      ),
    );
    if (intensity === this.intensity) return;
    this.intensity = intensity;
    await this.#applyAdjustment();
  }

  async #applyAdjustment(): Promise<void> {
    const planned = this.#desiredTarget();
    this.#settling = this.#grace.update(this.elapsed, planned);
    if (this.status === "paused") {
      this.controlTarget = planned;
      this.target = this.controlMode === "erg" ? planned : 0;
      return;
    }
    const target =
      this.controlMode === "erg"
        ? this.#erg.next(
            planned,
            this.controlTarget,
            this.trainer.capabilities.current?.powerRange,
            this.elapsed,
            this.#controlReading,
          )
        : planned;
    if (target !== this.controlTarget)
      await this.#operate((epoch) => this.#sendTarget(epoch, target));
  }

  async skipInterval(): Promise<void> {
    if (!this.workout || this.workout.sessionId === "ftp-test") return;
    if (this.workout.seconds === null || !["riding", "paused"].includes(this.status) || this.busy)
      return;
    this.workoutElapsed += currentStep(this.workout, this.workoutElapsed).remaining;
    if (this.workoutElapsed >= this.workout.seconds) await this.finish();
    else await this.#applyAdjustment();
  }

  extendInterval(seconds = 60): void {
    this.#extend(seconds, false);
  }

  extendRide(): void {
    this.#extend(300, true);
  }

  #extend(seconds: number, addBlock: boolean): void {
    if (!this.workout || this.workout.sessionId === "ftp-test") return;
    if (
      this.workout.seconds === null ||
      !["riding", "paused"].includes(this.status) ||
      this.busy ||
      !Number.isFinite(seconds) ||
      seconds <= 0 ||
      seconds > 600
    )
      return;
    const expandedSeconds = this.workout.steps.reduce((total, step) => total + step.seconds, 0);
    if (
      this.workout.seconds + seconds > WORKOUT_LIMITS.seconds ||
      expandedSeconds + seconds > WORKOUT_LIMITS.seconds
    ) {
      this.error = "A workout cannot exceed 24 hours.";
      return;
    }
    const index = currentStep(this.workout, this.workoutElapsed).index;
    const steps = addBlock
      ? extendWithSpin(this.workout, index, seconds)
      : this.workout.steps.map((step, i) =>
          i === index ? { ...step, seconds: step.seconds + seconds } : step,
        );
    if (steps.length > WORKOUT_LIMITS.steps) {
      this.error = "This workout already has the maximum number of intervals.";
      return;
    }
    this.workout = { ...this.workout, seconds: this.workout.seconds + seconds, steps };
    // A replay of extended intervals must keep the edited timings.
    delete this.workout.sessionId;
  }

  async #autoPause(reason: string): Promise<void> {
    if (!this.busy) await this.pause(reason);
  }

  async tick(): Promise<void> {
    if (this.status !== "riding" || !this.workout) return;
    const now = this.now();
    const delta = Math.max(0, (now - this.#lastTick) / 1000);
    this.#lastTick = now;
    if (delta > 5) this.#suspensionDetected = true;
    if (this.#suspensionDetected) {
      await this.#autoPause(
        "Ride paused because the browser or computer went to sleep. Resume when ready.",
      );
      return;
    }
    const telemetry = this.telemetry;
    if (now - this.#resumedAt > 6000 && !telemetry) {
      await this.#autoPause(
        "No fresh trainer data. Ride paused; check the Bluetooth connection before resuming.",
      );
      return;
    }
    const sources = this.sourceSnapshot?.();
    this.#pedalPause.observe(
      telemetry,
      now,
      telemetry?.cadenceAt ?? this.#signal.cadenceAt,
      sources?.cadence,
    );
    if (this.autoPauseSeconds === 0) {
      await this.#autoPause(
        "Pedaling stopped for 20 seconds. Ride paused. Start pedaling, then press Resume ride.",
      );
      return;
    }

    const seconds = Math.min(delta, (this.workout.seconds ?? Infinity) - this.workoutElapsed);
    this.elapsed += seconds;
    this.workoutElapsed += seconds;
    this.#trackSources(sources);
    this.#record(seconds, this.workout, telemetry);
    if (this.workout.seconds !== null && this.workoutElapsed >= this.workout.seconds) {
      await this.finish();
    } else if (!this.busy) await this.#applyAdjustment();
  }

  record(): RideRecord {
    return {
      version: 1,
      startedAt: this.startedAt,
      name: this.workout?.name ?? "Ride",
      simulator: this.simulator,
      ...(this.#testInterrupted ? { testInterrupted: true } : {}),
      ...(this.#plannedSlot ? { plannedSlot: this.#plannedSlot } : {}),
      ...(this.#ftpAtStart !== undefined ? { ftpAtStart: this.#ftpAtStart } : {}),
      seconds: this.elapsed,
      workoutElapsed: this.workoutElapsed,
      controlMode: this.controlMode,
      controlTarget: this.controlTarget,
      intensity: this.intensity,
      ...(this.controlMode === "erg" && this.workout?.referenceWatts !== undefined
        ? { referenceWatts: this.workout.referenceWatts }
        : {}),
      ...(this.routeId ? { routeId: this.routeId } : {}),
      distanceKm: this.distanceKm,
      averagePower: this.averagePower,
      workKj: this.workKj,
      measuredSeconds: this.#measuredSeconds,
      ...(this.workout?.seconds === null ? { openEnded: true } : {}),
      completed:
        this.status === "finished" &&
        this.workout?.seconds !== null &&
        this.workoutElapsed >= (this.workout?.seconds ?? Infinity),
      samples: [...this.samples],
      ...((this.status === "finished" ||
        (this.status === "interrupted" && this.workout?.sessionId === "ftp-test")) &&
      this.workout
        ? { plan: this.workout }
        : {}),
      ...(this.#sourceChanges.length ? { sourceChanges: [...this.#sourceChanges] } : {}),
    };
  }

  dispose(): void {
    for (const unsubscribe of this.#subscriptions) unsubscribe();
  }

  #resumeClock(): void {
    this.#lastTick = this.#resumedAt = this.now();
    this.#settling = this.#grace.update(this.elapsed, this.plannedTarget);
    this.#suspensionDetected = false;
    this.#signalBreak = this.samples.length > 0;
    this.#pedalPause.reset();
    this.#signal.reset();
    this.status = "riding";
    this.error = "";
  }

  #desiredTarget(): number {
    if (!this.workout) return 0;
    if (this.controlMode === "resistance")
      return resistanceTarget(this.resistance, this.trainer.capabilities.current?.resistanceRange);
    if (this.controlMode === "terrain")
      return terrainTarget(this.routeId, this.distanceKm, this.adjustment);
    return workoutTarget(
      currentStep(this.workout, this.workoutElapsed).step.watts,
      this.intensity,
      this.adjustment,
      this.trainer.capabilities.current?.powerRange,
    );
  }

  #initialTarget(resume: boolean): number {
    const planned = this.#desiredTarget();
    return this.controlMode === "erg"
      ? this.#erg.begin(
          planned,
          this.trainer.capabilities.current?.powerRange,
          this.elapsed,
          resume,
        )
      : planned;
  }

  async #sendTarget(epoch: number, target: number): Promise<void> {
    if (this.controlMode === "erg") await this.trainer.setTargetPower(target);
    else if (this.controlMode === "resistance") await this.trainer.setResistanceLevel(target);
    else await this.trainer.setSimulation({ gradePercent: target });
    if (epoch === this.#epoch) {
      this.controlTarget = target;
      this.target = this.controlMode === "erg" ? target : 0;
    }
  }

  async #operate(operation: (epoch: number) => Promise<void>): Promise<void> {
    const epoch = this.#epoch;
    const pending = (async () => {
      try {
        await operation(epoch);
      } catch (error) {
        if (epoch !== this.#epoch) return;
        let reason = message(error);
        this.status = "stopping";
        try {
          await this.#stopHardware();
        } catch {
          reason += " Resistance release could not be confirmed.";
        }
        if (epoch === this.#epoch)
          this.#interrupt(`${reason} Ride interrupted; reconnect before starting again.`);
      }
    })();
    this.#pending = pending;
    await pending;
    if (this.#pending === pending) this.#pending = undefined;
  }

  async #stopHardware(): Promise<void> {
    if (this.trainer.connection.current !== "ready") throw new Error("Trainer is disconnected.");
    // Stop also covers an uncertain start acknowledgement; never infer success from local state.
    await this.trainer.stop();
  }

  #interrupt(error: string): void {
    ++this.#epoch;
    this.error = error;
    this.status = "interrupted";
  }

  #trackSources(sources: SensorSourceSnapshot | undefined): void {
    if (!sources) return;
    const key = JSON.stringify(sources);
    if (key === this.#sourceKey) return;
    const previous = this.#sourceChanges.at(-1)?.sources;
    if (previous && JSON.stringify(previous.power) !== JSON.stringify(sources.power))
      this.#signalBreak = true;
    this.#sourceChanges.push({ seconds: this.elapsed, sources });
    this.#sourceKey = key;
  }

  #record(delta: number, workout: Workout, telemetry: TrainerTelemetry | null): void {
    const watts = telemetry?.instantaneousPowerWatts;
    const speed = telemetry?.instantaneousSpeedKph;
    if (watts !== undefined) {
      this.workKj += (Math.max(0, watts) * delta) / 1000;
      this.#measuredSeconds += delta;
    }
    if (speed !== undefined) this.distanceKm += (Math.max(0, speed) * delta) / 3600;
    if (watts === undefined) this.#signalBreak = true;
    const second = Math.floor(this.elapsed);
    if (second === this.#lastSample) return;
    this.#lastSample = second;
    // A sample at an interval boundary describes the effort that just ended.
    const { index, step } = currentStep(workout, this.workoutElapsed - delta);
    const plannedTarget =
      this.controlMode === "erg"
        ? workoutTarget(
            step.watts,
            this.intensity,
            this.adjustment,
            this.trainer.capabilities.current?.powerRange,
          )
        : 0;
    const ergState = this.#stateFor(plannedTarget);
    this.samples.push({
      ...(this.#signalBreak && watts !== undefined ? { signalBreak: true } : {}),
      intervalIndex: index,
      intervalName: step.name.slice(0, 100),
      seconds: this.elapsed,
      watts: watts ?? null,
      cadence: telemetry?.instantaneousCadenceRpm ?? null,
      speed: speed ?? null,
      target: this.target,
      ...(this.controlMode === "erg" ? { plannedTarget } : {}),
      ...(ergState ? { ergState } : {}),
      heartRate: telemetry?.heartRateBpm ?? null,
      distanceKm: this.distanceKm,
      ...(this.controlMode === "terrain" ? { grade: this.controlTarget } : {}),
      ...(this.controlMode === "resistance" ? { resistance: this.controlTarget } : {}),
    });
    this.#signalBreak = false;
  }
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function checkpointMeasuredSeconds(
  workout: Workout,
  record: Omit<RideRecord, "version"> & { version: unknown },
  simulator: boolean,
  adjustment: number,
): number {
  if (
    record.version !== 1 ||
    record.completed ||
    record.simulator !== simulator ||
    record.name !== workout.name ||
    !Number.isFinite(Date.parse(record.startedAt)) ||
    !Number.isFinite(adjustment) ||
    (record.workoutElapsed !== undefined && !nonnegative(record.workoutElapsed)) ||
    (record.controlMode !== undefined &&
      !["erg", "resistance", "terrain"].includes(record.controlMode)) ||
    (record.controlTarget !== undefined && !Number.isFinite(record.controlTarget)) ||
    !validWorkoutIntensity(record.intensity, record.controlMode) ||
    ![record.seconds, record.workKj, record.distanceKm].every(nonnegative) ||
    (record.averagePower !== null && !nonnegative(record.averagePower))
  )
    throw new Error("This ride checkpoint is invalid or belongs to a different ride.");
  assertCheckpointWorkout(workout, record.workoutElapsed ?? record.seconds);
  assertCheckpointSamples(record.samples, record.seconds);
  const legacyDuration =
    record.averagePower === null
      ? 0
      : record.averagePower > 0
        ? (record.workKj * 1000) / record.averagePower
        : record.seconds;
  const measured = record.measuredSeconds ?? Math.min(record.seconds, legacyDuration);
  if (!nonnegative(measured) || measured > record.seconds || (record.workKj > 0 && measured === 0))
    throw new Error("This ride checkpoint contains invalid measurements.");
  return measured;
}

function assertCheckpointWorkout(workout: Workout, elapsed: number): void {
  if (workout.steps.length === 0 || workout.steps.length > WORKOUT_LIMITS.steps)
    throw new Error("This workout has an invalid number of intervals.");
  const validSteps = workout.steps.every(
    (step) =>
      typeof step.name === "string" &&
      validWorkoutPower(step.watts) &&
      (step.endWatts === undefined || validWorkoutPower(step.endWatts)) &&
      (step.cadenceRpm === undefined || validWorkoutCadence(step.cadenceRpm)) &&
      step.seconds > 0 &&
      (Number.isFinite(step.seconds) ||
        (workout.seconds === null && workout.steps.length === 1 && step.seconds === Infinity)),
  );
  const expandedSeconds = workout.steps.reduce((seconds, step) => seconds + step.seconds, 0);
  if (
    !validSteps ||
    (workout.seconds !== null &&
      (!nonnegative(workout.seconds) ||
        workout.seconds > WORKOUT_LIMITS.seconds ||
        expandedSeconds > WORKOUT_LIMITS.seconds ||
        elapsed >= workout.seconds ||
        Math.abs(expandedSeconds - workout.seconds) > 0.001))
  ) {
    throw new Error("This workout is already complete or has invalid steps or duration.");
  }
}

function assertCheckpointSamples(samples: RideSample[], seconds: number): void {
  let previous = -1;
  for (const sample of samples) {
    if (
      !nonnegative(sample.seconds) ||
      sample.seconds < previous ||
      sample.seconds > seconds ||
      !nonnegative(sample.target) ||
      !validEffort(sample) ||
      ![sample.watts, sample.cadence, sample.speed].every(
        (value) => value === null || Number.isFinite(value),
      )
    ) {
      throw new Error("This ride checkpoint contains invalid samples.");
    }
    previous = sample.seconds;
  }
}

function nonnegative(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}
