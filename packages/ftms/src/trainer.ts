import {
  pauseCommand,
  requestControlCommand,
  resetCommand,
  simulationCommand,
  startCommand,
  stopCommand,
  spinDownCommand,
  targetCadenceCommand,
  targetPowerCommand,
  targetResistanceCommand,
} from "./commands.js";
import { ControlPointQueue, type ControlPointExecutionOptions } from "./control-point-queue.js";
import {
  FTMS_ERROR_CODE,
  FtmsCapabilityError,
  FtmsCommandSupersededError,
  FtmsControlError,
  FtmsError,
  FtmsRangeError,
  FtmsStateError,
  normalizeFtmsError,
} from "./errors.js";
import {
  parseCapabilities,
  parseIndoorBikeData,
  parseMachineStatus,
  parseSpinDownResponse,
  parseSupportedPowerRange,
  parseSupportedResistanceRange,
} from "./parsers.js";
import { EventSource, StateSource } from "./reactive.js";
import {
  CONTROL_RESULT,
  type CommandEvent,
  type ControlPointResponse,
  type SpinDownControl,
  type SpinDownResponse,
  type FtmsTransport,
  type MachineStatus,
  type SimulationParameters,
  type Trainer,
  type TrainerCapabilities,
  type TrainerOptions,
  type TrainerTelemetry,
  type Unsubscribe,
} from "./types.js";
import { FTMS_UUIDS } from "./uuids.js";

const RESULT_LABELS: Record<number, string> = {
  0x02: "not supported",
  0x03: "invalid parameter",
  0x04: "operation failed",
  0x05: "control not permitted",
};

export class FtmsTrainer implements Trainer {
  readonly #errorSource = new EventSource<Error>();
  readonly #reportSubscriberError = (error: unknown): void => {
    this.#errorSource.emit(normalizeFtmsError(error, "An FTMS stream subscriber threw an error."));
  };
  readonly #connectionSource = new StateSource<Trainer["connection"]["current"]>(
    "disconnected",
    this.#reportSubscriberError,
  );
  readonly #controlSource = new StateSource<Trainer["control"]["current"]>(
    "unavailable",
    this.#reportSubscriberError,
  );
  readonly #activitySource = new StateSource<Trainer["activity"]["current"]>(
    "idle",
    this.#reportSubscriberError,
  );
  readonly #capabilitySource = new StateSource<TrainerCapabilities | null>(
    null,
    this.#reportSubscriberError,
  );
  readonly #telemetrySource = new StateSource<TrainerTelemetry | null>(
    null,
    this.#reportSubscriberError,
  );
  readonly #controlResponseSource = new EventSource<ControlPointResponse>(
    this.#reportSubscriberError,
  );
  readonly #commandEventSource = new EventSource<CommandEvent>(this.#reportSubscriberError);
  readonly #machineStatusSource = new EventSource<Uint8Array>(this.#reportSubscriberError);
  readonly #machineStatusEventSource = new EventSource<MachineStatus>(this.#reportSubscriberError);

  readonly connection = this.#connectionSource.asReadonly();
  readonly control = this.#controlSource.asReadonly();
  readonly activity = this.#activitySource.asReadonly();
  readonly capabilities = this.#capabilitySource.asReadonly();
  readonly telemetry = this.#telemetrySource.asReadonly();
  readonly commandEvents = this.#commandEventSource.asReadonly();
  readonly controlResponses = this.#controlResponseSource.asReadonly();
  readonly machineStatus = this.#machineStatusSource.asReadonly();
  readonly machineStatusEvents = this.#machineStatusEventSource.asReadonly();
  readonly errors = this.#errorSource.asReadonly();

  #queue: ControlPointQueue | undefined;
  readonly #subscriptions: Unsubscribe[] = [];
  #connectPromise: Promise<TrainerCapabilities> | undefined;
  #disconnectPromise: Promise<void> | undefined;
  #nextCommandId = 0;
  #controlEpoch = 0;
  #connectionEpoch = 0;
  #activityEpoch = 0;
  #pendingSafety = 0;
  readonly #options: Required<TrainerOptions>;

  constructor(
    private readonly transport: FtmsTransport,
    options: TrainerOptions = {},
  ) {
    this.#options = {
      commandTimeoutMs: options.commandTimeoutMs ?? 4_000,
      autoStartTelemetry: options.autoStartTelemetry ?? true,
      strictProtocol: options.strictProtocol ?? true,
      resistanceControlFormat: options.resistanceControlFormat ?? "sint16",
    };
  }

  get deviceName(): string | undefined {
    return this.transport.deviceName;
  }

  async connect(): Promise<TrainerCapabilities> {
    if (this.#disconnectPromise) await this.#disconnectPromise;
    if (this.#connectPromise) return this.#connectPromise;
    const operation = this.#connectAfterDisconnect();
    this.#connectPromise = operation;
    try {
      return await operation;
    } finally {
      if (this.#connectPromise === operation) this.#connectPromise = undefined;
    }
  }

  async #connectAfterDisconnect(): Promise<TrainerCapabilities> {
    if (this.#disconnectPromise) await this.#disconnectPromise;
    if (this.#capabilitySource.current) {
      if (this.transport.isConnected) return this.#capabilitySource.current;
      // The link can drop before the platform dispatches a disconnect event.
      this.#handleDisconnect("Bluetooth connection lost.");
    }
    this.#connectionSource.setIfChanged("connecting");
    const connectionEpoch = this.#connectionEpoch;

    try {
      await this.transport.connect();
      this.#assertConnection(connectionEpoch);
      this.#subscriptions.push(
        this.transport.onDisconnect(() => this.#handleDisconnect("Bluetooth connection lost.")),
      );

      this.#queue = new ControlPointQueue(
        this.transport,
        this.#options.commandTimeoutMs,
        () => ++this.#nextCommandId,
      );
      await this.#queue.open();
      this.#assertConnection(connectionEpoch);
      this.#subscriptions.push(
        this.#queue.responses.subscribe((response) => {
          if (response.resultCode === CONTROL_RESULT.controlNotPermitted) this.#revokeControl();
          this.#controlResponseSource.emit(response);
        }),
        this.#queue.commandEvents.subscribe((event) => this.#commandEventSource.emit(event)),
        this.#queue.errors.subscribe((error) => this.#errorSource.emit(error)),
      );

      const capabilities = parseCapabilities(await this.transport.read(FTMS_UUIDS.feature));
      if (capabilities.supportsPowerTarget) {
        const powerRange = await this.#readOptionalRange(
          FTMS_UUIDS.supportedPowerRange,
          parseSupportedPowerRange,
        );
        if (powerRange) capabilities.powerRange = powerRange;
      }
      if (capabilities.supportsResistanceTarget) {
        const resistanceRange = await this.#readOptionalRange(
          FTMS_UUIDS.supportedResistanceRange,
          parseSupportedResistanceRange,
        );
        if (resistanceRange) capabilities.resistanceRange = resistanceRange;
      }
      this.#assertConnection(connectionEpoch);
      this.#capabilitySource.set(capabilities);

      if (this.#options.autoStartTelemetry) {
        this.#subscriptions.push(
          await this.#subscribe(FTMS_UUIDS.indoorBikeData, connectionEpoch, (value) => {
            try {
              this.#telemetrySource.set(parseIndoorBikeData(value));
            } catch (error) {
              this.#errorSource.emit(error instanceof Error ? error : new FtmsError(String(error)));
            }
          }),
        );
      }

      try {
        this.#subscriptions.push(
          await this.#subscribe(FTMS_UUIDS.machineStatus, connectionEpoch, (value) => {
            const bytes = new Uint8Array(
              value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength),
            );
            try {
              const status = parseMachineStatus(value);
              this.#applyMachineStatus(status);
              this.#machineStatusEventSource.emit(status);
            } catch (error) {
              this.#errorSource.emit(
                normalizeFtmsError(error, "Parsing Fitness Machine Status failed."),
              );
            }
            this.#machineStatusSource.emit(bytes);
          }),
        );
      } catch (error) {
        const normalized = normalizeFtmsError(
          error,
          "Fitness Machine Status notifications are unavailable.",
          FTMS_ERROR_CODE.transportFailure,
        );
        if (this.#options.strictProtocol) throw normalized;
        this.#errorSource.emit(normalized);
      }

      this.#assertConnection(connectionEpoch);
      this.#connectionSource.setIfChanged("ready");
      return capabilities;
    } catch (error) {
      const normalized = normalizeFtmsError(
        error,
        "Connecting to the FTMS trainer failed.",
        FTMS_ERROR_CODE.transportFailure,
      );
      this.#connectionSource.setIfChanged("error");
      this.#errorSource.emit(normalized);
      try {
        await this.#cleanup(true);
      } catch (cleanupError) {
        this.#errorSource.emit(
          normalizeFtmsError(cleanupError, "Cleaning up a failed connection failed."),
        );
      }
      throw normalized;
    }
  }

  async disconnect(): Promise<void> {
    if (this.#disconnectPromise) return this.#disconnectPromise;
    const operation = this.#disconnectAfterConnect();
    this.#disconnectPromise = operation;
    try {
      await operation;
    } finally {
      if (this.#disconnectPromise === operation) this.#disconnectPromise = undefined;
    }
  }

  async #disconnectAfterConnect(): Promise<void> {
    if (this.#connectPromise) {
      try {
        await this.#connectPromise;
      } catch {
        // Failed connect() already performs cleanup; disconnect remains idempotent.
      }
    }
    try {
      await this.#cleanup(true);
    } catch (error) {
      const normalized = normalizeFtmsError(
        error,
        "Disconnecting from the FTMS trainer failed.",
        FTMS_ERROR_CODE.transportFailure,
      );
      this.#errorSource.emit(normalized);
      throw normalized;
    } finally {
      this.#connectionSource.setIfChanged("disconnected");
    }
  }

  async acquireControl(): Promise<ControlPointResponse> {
    this.#assertNoPendingSafety();
    const controlEpoch = this.#controlEpoch;
    this.#controlSource.setIfChanged("requesting");
    try {
      return await this.#command(requestControlCommand(), {}, () => {
        this.#controlSource.setIfChanged("owned");
      });
    } catch (error) {
      if (controlEpoch === this.#controlEpoch && this.#controlSource.current === "requesting") {
        this.#controlSource.setIfChanged("unavailable");
      }
      throw error;
    }
  }

  async start(): Promise<ControlPointResponse> {
    return this.#command(startCommand(), { coalesceKey: "start" }, () => {
      if (this.#pendingSafety > 0) {
        throw new FtmsCommandSupersededError("Start was superseded by a pause, stop or reset.");
      }
      this.#activitySource.setIfChanged("running");
    });
  }

  async pause(): Promise<ControlPointResponse> {
    const activityEpoch = this.#activityEpoch;
    return this.#safetyCommand(pauseCommand(), () => {
      if (activityEpoch === this.#activityEpoch) this.#activitySource.setIfChanged("paused");
    });
  }

  async stop(): Promise<ControlPointResponse> {
    try {
      return await this.#safetyCommand(
        stopCommand(),
        () => this.#activitySource.setIfChanged("idle"),
        () => this.#activitySource.setIfChanged("stopping"),
      );
    } catch (error) {
      if (this.#activitySource.current === "stopping") this.#activitySource.setIfChanged("idle");
      this.#errorSource.emit(error instanceof Error ? error : new FtmsError(String(error)));
      throw error;
    }
  }

  async reset(): Promise<ControlPointResponse> {
    return this.#safetyCommand(resetCommand(), () => {
      this.#controlSource.setIfChanged("unavailable");
      this.#activitySource.setIfChanged("idle");
    });
  }

  async #safetyCommand(
    command: Uint8Array,
    onSuccess: () => void,
    onStart?: () => void,
  ): Promise<ControlPointResponse> {
    // Activity subscribers can synchronously attempt another command.
    this.#pendingSafety++;
    try {
      onStart?.();
      return await this.#command(
        command,
        { cancelQueuedKeys: ["setpoint", "cadence", "spindown", "start"], priority: "safety" },
        onSuccess,
      );
    } finally {
      this.#pendingSafety--;
    }
  }

  async setTargetPower(watts: number): Promise<ControlPointResponse> {
    const capabilities = this.#requireCapabilities();
    if (!capabilities.supportsPowerTarget) {
      throw new FtmsCapabilityError("This trainer does not advertise power target control.");
    }
    this.#assertRange(watts, capabilities.powerRange, "Target power");
    return this.#command(targetPowerCommand(watts), { coalesceKey: "setpoint" });
  }

  async setTargetCadence(rpm: number): Promise<ControlPointResponse> {
    if (!this.#requireCapabilities().supportsTargetCadence) {
      throw new FtmsCapabilityError("This trainer does not advertise target cadence control.");
    }
    return this.#command(targetCadenceCommand(rpm), { coalesceKey: "cadence" });
  }

  async spinDown(control: SpinDownControl): Promise<SpinDownResponse> {
    if (!this.#requireCapabilities().supportsSpindown) {
      throw new FtmsCapabilityError("This trainer does not advertise spin-down control.");
    }
    return parseSpinDownResponse(
      await this.#command(spinDownCommand(control), { coalesceKey: "spindown" }),
    );
  }

  async setResistanceLevel(level: number): Promise<ControlPointResponse> {
    const capabilities = this.#requireCapabilities();
    if (!capabilities.supportsResistanceTarget) {
      throw new FtmsCapabilityError("This trainer does not advertise resistance target control.");
    }
    this.#assertRange(level, capabilities.resistanceRange, "Resistance level");
    return this.#command(targetResistanceCommand(level, this.#options.resistanceControlFormat), {
      coalesceKey: "setpoint",
    });
  }

  async setSimulation(parameters: SimulationParameters): Promise<ControlPointResponse> {
    if (!this.#requireCapabilities().supportsSimulation) {
      throw new FtmsCapabilityError(
        "This trainer does not advertise indoor bike simulation control.",
      );
    }
    return this.#command(simulationCommand(parameters), { coalesceKey: "setpoint" });
  }

  #assertNoPendingSafety(): void {
    if (this.#pendingSafety > 0) {
      throw new FtmsStateError(
        "Wait for the pending pause, stop or reset before issuing commands.",
      );
    }
  }

  async #command(
    command: Uint8Array,
    options: ControlPointExecutionOptions = {},
    onSuccess?: () => void,
  ): Promise<ControlPointResponse> {
    if (!this.transport.isConnected || !this.#queue) {
      throw new FtmsStateError(
        "Connect to a trainer before sending control commands.",
        FTMS_ERROR_CODE.notConnected,
      );
    }
    const safety = options.priority === "safety";
    if (!safety) this.#assertNoPendingSafety();
    const controlEpoch = this.#controlEpoch;
    const activityEpoch = this.#activityEpoch;
    const response = await this.#queue.execute(command, options);
    if (response.resultCode !== CONTROL_RESULT.success) {
      const label =
        RESULT_LABELS[response.resultCode] ?? `result 0x${response.resultCode.toString(16)}`;
      throw new FtmsControlError(
        `FTMS command 0x${response.requestOpcode.toString(16)} failed: ${label}.`,
        response,
      );
    }
    if (controlEpoch !== this.#controlEpoch) {
      throw new FtmsStateError("Trainer control was lost before the command completed.");
    }
    if (!safety && activityEpoch !== this.#activityEpoch) {
      throw new FtmsStateError("The trainer stopped or paused before the command completed.");
    }
    onSuccess?.();
    return response;
  }

  #revokeControl(): void {
    this.#controlEpoch += 1;
    this.#queue?.cancelQueued(
      new FtmsStateError("Trainer control was lost before the command completed."),
    );
    this.#controlSource.setIfChanged("revoked");
    this.#activitySource.setIfChanged("idle");
  }

  #assertConnection(epoch: number): void {
    if (epoch !== this.#connectionEpoch || !this.transport.isConnected) {
      throw new FtmsStateError(
        "Trainer disconnected during connection setup.",
        FTMS_ERROR_CODE.operationClosed,
      );
    }
  }

  async #subscribe(
    characteristic: number,
    epoch: number,
    listener: (value: DataView) => void,
  ): Promise<Unsubscribe> {
    const unsubscribe = await this.transport.subscribe(characteristic, (value) => {
      if (epoch === this.#connectionEpoch) listener(value);
    });
    try {
      this.#assertConnection(epoch);
    } catch (error) {
      unsubscribe();
      throw error;
    }
    return unsubscribe;
  }

  #requireCapabilities(): TrainerCapabilities {
    if (!this.#capabilitySource.current) {
      throw new FtmsStateError(
        "Trainer capabilities are unavailable before connect().",
        FTMS_ERROR_CODE.notConnected,
      );
    }
    return this.#capabilitySource.current;
  }

  #assertRange(value: number, range: TrainerCapabilities["powerRange"], label: string): void {
    if (!Number.isFinite(value)) {
      throw new FtmsRangeError(`${label} must be a finite number.`);
    }
    if (range && (value < range.minimum || value > range.maximum)) {
      throw new FtmsRangeError(
        `${label} ${value} is outside the trainer's range ${range.minimum}–${range.maximum}.`,
      );
    }
    if (range?.increment && range.increment > 0) {
      const steps = (value - range.minimum) / range.increment;
      if (Math.abs(steps - Math.round(steps)) > 1e-9) {
        throw new FtmsRangeError(
          `${label} ${value} does not align with the trainer's ${range.increment} increment.`,
        );
      }
    }
  }

  async #readOptionalRange(
    uuid: number,
    parse: (view: DataView) => NonNullable<TrainerCapabilities["powerRange"]>,
  ): Promise<NonNullable<TrainerCapabilities["powerRange"]> | undefined> {
    try {
      return parse(await this.transport.read(uuid));
    } catch (error) {
      const normalized = normalizeFtmsError(
        error,
        `Reading advertised FTMS range 0x${uuid.toString(16)} failed.`,
        FTMS_ERROR_CODE.transportFailure,
      );
      if (this.#options.strictProtocol) throw normalized;
      this.#errorSource.emit(normalized);
      return undefined;
    }
  }

  #applyMachineStatus(status: MachineStatus): void {
    switch (status.kind) {
      case "reset":
      case "stopped-or-paused-by-user":
      case "stopped-by-safety-key":
        this.#activityEpoch++;
        this.#queue?.interrupt(new FtmsStateError("The trainer stopped or paused."));
        if (status.kind === "reset") this.#controlSource.setIfChanged("unavailable");
        this.#activitySource.setIfChanged(
          status.kind === "stopped-or-paused-by-user" &&
            status.decodedParameters?.control === "pause"
            ? "paused"
            : "idle",
        );
        break;
      case "started-or-resumed-by-user":
        if (!this.#pendingSafety) this.#activitySource.setIfChanged("running");
        break;
      case "control-permission-lost":
        this.#queue?.interrupt(
          new FtmsStateError("Trainer control was lost before the command completed."),
        );
        this.#revokeControl();
        break;
      case "target-speed-changed":
      case "target-inclination-changed":
      case "target-resistance-changed":
      case "target-power-changed":
      case "target-heart-rate-changed":
      case "target-energy-changed":
      case "target-steps-changed":
      case "target-strides-changed":
      case "target-distance-changed":
      case "target-training-time-changed":
      case "target-time-two-heart-rate-zones-changed":
      case "target-time-three-heart-rate-zones-changed":
      case "target-time-five-heart-rate-zones-changed":
      case "simulation-parameters-changed":
      case "wheel-circumference-changed":
      case "spin-down-status":
      case "target-cadence-changed":
      case "unknown":
        break;
    }
  }

  #handleDisconnect(reason: string): void {
    this.#controlEpoch += 1;
    this.#connectionEpoch += 1;
    this.#queue?.close(reason);
    this.#queue = undefined;
    this.#unsubscribeAll();
    this.#capabilitySource.setIfChanged(null);
    this.#telemetrySource.setIfChanged(null);
    this.#controlSource.setIfChanged("unavailable");
    this.#activitySource.setIfChanged("idle");
    this.#connectionSource.setIfChanged("disconnected");
  }

  async #cleanup(disconnectTransport: boolean): Promise<void> {
    this.#controlEpoch += 1;
    this.#connectionEpoch += 1;
    this.#queue?.close();
    this.#queue = undefined;
    this.#unsubscribeAll();
    this.#capabilitySource.setIfChanged(null);
    this.#telemetrySource.setIfChanged(null);
    this.#controlSource.setIfChanged("unavailable");
    this.#activitySource.setIfChanged("idle");
    if (disconnectTransport && this.transport.isConnected) await this.transport.disconnect();
  }

  #unsubscribeAll(): void {
    for (const unsubscribe of this.#subscriptions.splice(0)) {
      try {
        unsubscribe();
      } catch (error) {
        this.#errorSource.emit(normalizeFtmsError(error, "Unsubscribing from FTMS failed."));
      }
    }
  }
}
