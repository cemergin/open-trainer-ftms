// Deliberately separate from the command desk. These are simulated sensor
// readings and have no reference to a trainer or Bluetooth transport.
interface Reading {
  powerWatts?: number;
  cadenceRpm?: number;
  drop?: boolean;
  split?: "powerFirst" | "cadenceFirst";
}

const steps = [80, 90, 100, 180, 60];
const stepMs = 5000;
export const scenarios = {
  down: "−10 W",
  up: "+10 W",
  steady: "105 W",
  sprint: "Sprint 180 W",
  slow: "−10 rpm",
  fast: "+10 rpm",
  cadence: "0 rpm",
  coast: "Coast",
  recover: "Recover 60 W",
  gap: "6 s dropout",
  powerFirst: "Watts → rpm",
  cadenceFirst: "rpm → watts",
  combined: "Together",
  workout: "Run 25 s workout",
  reset: "Follow targets",
};
export type Scenario = keyof typeof scenarios;

const presets = {
  steady: { powerWatts: 105, cadenceRpm: 85 },
  sprint: { powerWatts: 180, cadenceRpm: 105 },
  recover: { powerWatts: 60, cadenceRpm: 70 },
  coast: { powerWatts: 0, cadenceRpm: 0 },
};

export class LabScenarios {
  #held: Reading = {};
  #split: Reading["split"];
  #started: number | undefined;
  #gapUntil = 0;

  reset(): void {
    this.#held = {};
    this.#split = undefined;
    this.#started = undefined;
    this.#gapUntil = 0;
  }

  apply(action: Scenario, watts: number, rpm: number): void {
    if (action === "gap") {
      this.#gapUntil = performance.now() + 6000;
      return;
    }
    if (action === "powerFirst" || action === "cadenceFirst" || action === "combined") {
      this.#split = action === "combined" ? undefined : action;
      return;
    }
    const current = this.sample();
    const power = current.powerWatts ?? watts;
    const cadence = current.cadenceRpm ?? rpm;
    this.reset();
    if (action !== "reset") this.#split = current.split;
    switch (action) {
      case "workout":
        this.#started = performance.now();
        break;
      case "up":
      case "down":
        this.#held = {
          ...(current.cadenceRpm !== undefined ? { cadenceRpm: current.cadenceRpm } : {}),
          powerWatts: Math.max(0, Math.min(1800, power + (action === "up" ? 10 : -10))),
        };
        break;
      case "slow":
      case "fast":
        this.#held = {
          powerWatts: power,
          cadenceRpm: Math.max(0, Math.min(250, cadence + (action === "fast" ? 10 : -10))),
        };
        break;
      case "cadence":
        this.#held = { powerWatts: power, cadenceRpm: 0 };
        break;
      case "reset":
        break;
      case "coast":
      case "recover":
      case "sprint":
      case "steady":
        this.#held = presets[action];
    }
  }

  sample(): Reading {
    const now = performance.now();
    const index = this.#started === undefined ? -1 : Math.floor((now - this.#started) / stepMs);
    const watts = steps[index];
    const values = watts === undefined ? this.#held : { powerWatts: watts };
    const reading = this.#split ? { ...values, split: this.#split } : values;
    return now < this.#gapUntil ? { ...reading, drop: true } : reading;
  }

  get status(): string {
    return this.#split ? scenarios[this.#split] + " · " + this.#status() : this.#status();
  }

  #status(): string {
    const { powerWatts, cadenceRpm, drop } = this.sample();
    if (drop) return "Bike data muted · resumes automatically after 6 s";
    if (powerWatts === undefined) return "Following simulator targets · no sensor overrides";
    if (this.#started !== undefined)
      return `Workout · ${powerWatts} W · 5 s per step, then follows targets`;
    return `Holding ${powerWatts} W${cadenceRpm === undefined ? "" : ` · ${cadenceRpm} rpm`} · simulator only`;
  }
}
