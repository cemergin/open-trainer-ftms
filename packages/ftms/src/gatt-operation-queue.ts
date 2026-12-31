import { FTMS_ERROR_CODE, FtmsStateError } from "./errors.js";

export class AsyncOperationQueue {
  #tail: Promise<void> = Promise.resolve();
  #closed: FtmsStateError | undefined;
  readonly #pending = new Set<(error: FtmsStateError) => void>();

  run<T>(operation: () => Promise<T>): Promise<T> {
    if (this.#closed) return Promise.reject(this.#closed);
    const result = new Promise<T>((resolve, reject) => {
      this.#pending.add(reject);
      void this.#tail.then(async () => {
        if (!this.#pending.has(reject)) return;
        try {
          resolve(await operation());
        } catch (error) {
          reject(
            error instanceof Error ? error : new Error("GATT operation failed.", { cause: error }),
          );
        } finally {
          this.#pending.delete(reject);
        }
      });
    });
    this.#tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  close(reason = "Bluetooth operation queue closed."): void {
    this.#closed = new FtmsStateError(reason, FTMS_ERROR_CODE.operationClosed);
    // A platform call may never settle after link loss. Release its callers and
    // skip queued work without making the next connection wait for that call.
    for (const reject of this.#pending) reject(this.#closed);
    this.#pending.clear();
    this.#tail = Promise.resolve();
  }

  reopen(): void {
    this.#closed = undefined;
  }
}
