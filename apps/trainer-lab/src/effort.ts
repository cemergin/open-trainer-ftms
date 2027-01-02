export function pocketTolerance(target: number): number {
  return Math.max(8, target * 0.05);
}

export function inPocket(watts: number | null, target: number): boolean {
  return watts !== null && target > 0 && Math.abs(watts - target) <= pocketTolerance(target);
}

// Use active ride time so pauses and replay never spend the settling period.
export class EffortGrace {
  #previous = 0;
  #until = 0;

  update(seconds: number, target: number): boolean {
    if (target <= 0) this.#until = 0;
    else if (this.#previous > 0 && Math.abs(target - this.#previous) > this.#previous * 0.1)
      this.#until = seconds + 5;
    this.#previous = target;
    return seconds < this.#until;
  }
}
