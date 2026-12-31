import {
  FTMS_ERROR_CODE,
  FtmsCommandSupersededError,
  FtmsError,
  FtmsProtocolError,
  FtmsStateError,
  FtmsTimeoutError,
  normalizeFtmsError,
} from "./errors.js";
import { parseControlPointResponse } from "./parsers.js";
import { EventSource } from "./reactive.js";
import type {
  CommandEvent,
  CommandPhase,
  ControlPointResponse,
  FtmsTransport,
  Unsubscribe,
} from "./types.js";
import { FTMS_UUIDS } from "./uuids.js";

export interface ControlPointExecutionOptions {
  readonly priority?: "normal" | "safety";
  readonly coalesceKey?: string;
  readonly cancelQueuedKeys?: readonly string[];
}

interface QueuedCommand {
  readonly id: number;
  readonly queuedAt: number;
  sentAt?: number;
  readonly command: Uint8Array;
  readonly opcode: number;
  readonly priority: "normal" | "safety";
  readonly coalesceKey: string | undefined;
  readonly resolve: (response: ControlPointResponse) => void;
  readonly reject: (error: Error) => void;
}

interface PendingCommand extends QueuedCommand {
  timer: ReturnType<typeof setTimeout>;
  readonly dispatch: AbortController;
  cancelled?: boolean;
}

function desynchronizedCommand(opcode: number): FtmsStateError {
  return new FtmsStateError(
    `FTMS command 0x${opcode.toString(16)} is waiting for a late response after timing out. Reconnect if the trainer does not respond.`,
    FTMS_ERROR_CODE.commandDesynchronized,
    { details: { opcode } },
  );
}

export class ControlPointQueue {
  readonly #responseSource = new EventSource<ControlPointResponse>();
  readonly #errorSource = new EventSource<Error>();
  readonly #commandSource = new EventSource<CommandEvent>((error) =>
    this.#errorSource.emit(normalizeFtmsError(error, "A command event subscriber failed.")),
  );
  readonly commandEvents = this.#commandSource.asReadonly();
  #nextId = 0;
  readonly responses = this.#responseSource.asReadonly();
  readonly errors = this.#errorSource.asReadonly();

  readonly #queued: QueuedCommand[] = [];
  readonly #desynchronizedOpcodes = new Set<number>();
  #pending: PendingCommand | undefined;
  #unsubscribe: Unsubscribe | undefined;
  #openPromise: Promise<void> | undefined;
  #generation = 0;
  #closed = true;

  constructor(
    private readonly transport: FtmsTransport,
    private readonly timeoutMs: number,
    private readonly nextId: () => number = () => ++this.#nextId,
  ) {}

  async open(): Promise<void> {
    if (this.#unsubscribe) return;
    if (this.#openPromise) return this.#openPromise;
    const operation = this.#open();
    this.#openPromise = operation;
    try {
      await operation;
    } finally {
      if (this.#openPromise === operation) this.#openPromise = undefined;
    }
  }

  async #open(): Promise<void> {
    const generation = this.#generation;
    this.#desynchronizedOpcodes.clear();
    try {
      const unsubscribe = await this.transport.subscribe(FTMS_UUIDS.controlPoint, (value) => {
        if (generation === this.#generation) this.#handleResponse(value);
      });
      if (generation !== this.#generation) {
        unsubscribe();
        throw new FtmsStateError(
          "Control point closed while opening.",
          FTMS_ERROR_CODE.operationClosed,
        );
      }
      this.#unsubscribe = unsubscribe;
      this.#closed = false;
    } catch (error) {
      if (generation === this.#generation) this.#closed = true;
      throw normalizeFtmsError(
        error,
        "Subscribing to the FTMS control point failed.",
        FTMS_ERROR_CODE.transportFailure,
      );
    }
  }

  execute(
    command: Uint8Array,
    options: ControlPointExecutionOptions = {},
  ): Promise<ControlPointResponse> {
    const payload = command.slice();
    const opcode = payload[0];
    if (opcode === undefined) {
      return Promise.reject(new FtmsProtocolError("FTMS commands cannot be empty."));
    }
    if (this.#closed) {
      return Promise.reject(
        new FtmsStateError(
          "Cannot send a command through a closed control point.",
          FTMS_ERROR_CODE.operationClosed,
        ),
      );
    }
    if (this.#desynchronizedOpcodes.has(opcode)) {
      return Promise.reject(desynchronizedCommand(opcode));
    }

    return new Promise<ControlPointResponse>((resolve, reject) => {
      const cancelKeys = new Set(options.cancelQueuedKeys ?? []);
      if (cancelKeys.size > 0) {
        // A transport may still be waiting to send the active procedure. Once
        // dispatched, only its indication or timeout can free the FTMS slot.
        const pending = this.#pending;
        if (pending?.coalesceKey && cancelKeys.has(pending.coalesceKey)) {
          pending.dispatch.abort(
            new FtmsCommandSupersededError("Command superseded before dispatch."),
          );
        }
        this.#rejectQueued(
          (entry) => entry.coalesceKey !== undefined && cancelKeys.has(entry.coalesceKey),
        );
      }
      if (options.coalesceKey) {
        this.#rejectQueued((entry) => entry.coalesceKey === options.coalesceKey);
      }

      const entry: QueuedCommand = {
        id: this.nextId(),
        queuedAt: performance.now(),
        command: payload,
        opcode,
        priority: options.priority ?? "normal",
        coalesceKey: options.coalesceKey,
        resolve,
        reject,
      };
      if (entry.priority === "safety") {
        const firstNormal = this.#queued.findIndex((queued) => queued.priority === "normal");
        if (firstNormal === -1) this.#queued.push(entry);
        else this.#queued.splice(firstNormal, 0, entry);
      } else {
        this.#queued.push(entry);
      }
      this.#event(entry, "queued");
      this.#pump();
    });
  }

  close(reason = "Control point closed."): void {
    this.#closed = true;
    this.#generation += 1;
    this.#openPromise = undefined;
    const unsubscribe = this.#unsubscribe;
    this.#unsubscribe = undefined;
    try {
      unsubscribe?.();
    } catch (error) {
      this.#errorSource.emit(
        normalizeFtmsError(error, "Unsubscribing from the control point failed."),
      );
    }
    this.#desynchronizedOpcodes.clear();
    const closedError = new FtmsStateError(reason, FTMS_ERROR_CODE.operationClosed);
    if (this.#pending) {
      clearTimeout(this.#pending.timer);
      const pending = this.#pending;
      this.#pending = undefined;
      pending.dispatch.abort(closedError);
      if (!pending.cancelled) this.#reject(pending, closedError, "cancelled");
    }
    this.cancelQueued(closedError);
  }

  cancelQueued(reason: Error): void {
    for (const queued of this.#queued.splice(0)) this.#reject(queued, reason, "cancelled");
  }

  /** Retire stale work without overlapping a procedure already sent to the trainer. */
  interrupt(reason: Error): void {
    const pending = this.#pending;
    this.#cancelNormalQueue(reason);
    if (pending?.priority === "normal" && !pending.cancelled && this.#pending === pending) {
      pending.cancelled = true;
      pending.dispatch.abort(reason);
      this.#reject(pending, reason, "cancelled");
    }
  }

  #cancelNormalQueue(reason: Error): void {
    // Safety commands are kept at the front and may still need to reach the trainer.
    const first = this.#queued.findIndex((entry) => entry.priority === "normal");
    if (first < 0) return;
    for (const entry of this.#queued.splice(first)) {
      if (this.#desynchronizedOpcodes.has(entry.opcode)) {
        this.#reject(entry, desynchronizedCommand(entry.opcode));
      } else this.#reject(entry, reason, "cancelled");
    }
  }

  #rejectQueued(predicate: (entry: QueuedCommand) => boolean): void {
    for (let index = this.#queued.length - 1; index >= 0; index -= 1) {
      const entry = this.#queued[index];
      if (!entry || !predicate(entry)) continue;
      this.#queued.splice(index, 1);
      this.#reject(
        entry,
        new FtmsCommandSupersededError("FTMS command was superseded before it was sent.", {
          details: { opcode: entry.opcode },
        }),
        "superseded",
      );
    }
  }

  #pump(): void {
    if (this.#closed || this.#pending) return;
    const entry = this.#queued.shift();
    if (!entry) return;
    if (this.#desynchronizedOpcodes.has(entry.opcode)) {
      this.#reject(entry, desynchronizedCommand(entry.opcode));
      this.#pump();
      return;
    }

    const pending: PendingCommand = {
      ...entry,
      dispatch: new AbortController(),
      timer: setTimeout(() => this.#timeout(pending), this.timeoutMs),
    };
    this.#pending = pending;
    pending.sentAt = performance.now();
    this.#event(pending, "sent");
    if (this.#pending !== pending) return;
    if (pending.cancelled) {
      this.#drainCancelled(pending);
      return;
    }
    void this.#write(pending);
  }

  #timeout(pending: PendingCommand): void {
    if (this.#pending !== pending) return;
    this.#pending = undefined;
    const { opcode } = pending;
    this.#desynchronizedOpcodes.add(opcode);
    pending.dispatch.abort();
    this.#cancelNormalQueue(new FtmsStateError("An earlier trainer command timed out."));
    if (!pending.cancelled) {
      this.#reject(
        pending,
        new FtmsTimeoutError(`FTMS command 0x${opcode.toString(16)} timed out.`, {
          details: { opcode, timeoutMs: this.timeoutMs },
        }),
        "timedout",
      );
    }
    this.#pump();
  }

  async #write(pending: PendingCommand): Promise<void> {
    try {
      await this.transport.write(FTMS_UUIDS.controlPoint, pending.command, pending.dispatch.signal);
    } catch (error) {
      if (this.#pending !== pending) return;
      this.#pending = undefined;
      clearTimeout(pending.timer);
      if (!pending.cancelled) {
        this.#cancelNormalQueue(new FtmsStateError("An earlier trainer write failed."));
        this.#reject(
          pending,
          normalizeFtmsError(
            error,
            "Writing the FTMS control command failed.",
            FTMS_ERROR_CODE.transportFailure,
          ),
        );
      }
      this.#pump();
    }
  }

  #drainCancelled(pending: PendingCommand): void {
    this.#pending = undefined;
    clearTimeout(pending.timer);
    this.#pump();
  }

  #event(
    entry: QueuedCommand,
    phase: CommandPhase,
    details: Pick<CommandEvent, "resultCode" | "errorCode"> = {},
  ): void {
    const now = performance.now();
    this.#commandSource.emit(
      Object.freeze({
        id: entry.id,
        opcode: entry.opcode,
        phase,
        elapsedMs: Math.max(0, now - entry.queuedAt),
        ...(entry.sentAt === undefined ? {} : { latencyMs: Math.max(0, now - entry.sentAt) }),
        ...details,
      }),
    );
  }

  #reject(entry: QueuedCommand, error: Error, phase: CommandPhase = "rejected"): void {
    this.#event(entry, phase, {
      errorCode: error instanceof FtmsError ? error.code : FTMS_ERROR_CODE.unknown,
    });
    entry.reject(error);
  }

  #handleResponse(value: DataView): void {
    let response: ControlPointResponse;
    try {
      response = parseControlPointResponse(value);
    } catch (error) {
      this.#errorSource.emit(
        error instanceof FtmsProtocolError
          ? error
          : new FtmsProtocolError("Invalid Fitness Machine Control Point response.", {
              cause: error,
            }),
      );
      return;
    }

    if (this.#desynchronizedOpcodes.delete(response.requestOpcode)) {
      this.#pump();
      return;
    }
    const pending = this.#pending;
    const matches = pending?.opcode === response.requestOpcode;
    if (!matches || !pending.cancelled) this.#responseSource.emit(response);
    if (!matches || pending !== this.#pending) return;
    if (pending.cancelled) {
      this.#drainCancelled(pending);
      return;
    }
    this.#pending = undefined;
    clearTimeout(pending.timer);
    this.#event(pending, response.resultCode === 1 ? "acknowledged" : "rejected", {
      resultCode: response.resultCode,
      ...(response.resultCode === 1 ? {} : { errorCode: FTMS_ERROR_CODE.controlRejected }),
    });
    pending.resolve(response);
    this.#pump();
  }
}
