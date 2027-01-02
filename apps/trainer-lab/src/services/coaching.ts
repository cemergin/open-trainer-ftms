import type { Ride } from "../ride";
import { currentStep, type WorkoutStep } from "../workout";
import { workoutTarget } from "../workout-intensity";

function describeStep(ride: Ride, step: WorkoutStep, planned?: number): string {
  const watts =
    ride.controlMode === "erg"
      ? (planned ??
        workoutTarget(
          step.watts,
          ride.intensity,
          ride.adjustment,
          ride.trainer.capabilities.current?.powerRange,
        ))
      : undefined;
  const power = watts === undefined ? "" : ` ${watts} watts.`;
  const cadence = step.cadenceRpm ? ` Aim for ${step.cadenceRpm} RPM.` : "";
  return `${step.name}.${power}${cadence}`;
}

export class RideCoach {
  #audio: AudioContext | undefined;
  #sound = false;
  #speech = false;
  #last = "";
  #preview = "";
  #ride = "";
  #step = -1;
  #intensity = 100;
  #finished = false;
  async enable(sound: boolean, speech = false): Promise<void> {
    const startSpeech = speech && !this.#speech;
    this.#sound = this.#speech = false;
    if (!speech) this.stop();
    try {
      if (
        speech &&
        (typeof speechSynthesis === "undefined" || typeof SpeechSynthesisUtterance === "undefined")
      )
        throw new Error("Spoken coaching is unavailable in this browser.");
      if (sound) {
        if (typeof AudioContext === "undefined")
          throw new Error("Audio coaching is unavailable in this browser.");
        this.#audio ??= new AudioContext();
        await this.#audio.resume();
        if (this.#audio.state !== "running")
          throw new Error("Click Audio cues again to enable sound.");
      }
      this.#sound = sound;
      this.#speech = speech;
      if (startSpeech) {
        this.#step = -1;
        this.#preview = this.#last = "";
      }
      this.#tone(660);
    } catch (error) {
      this.#sound = this.#speech = false;
      this.stop();
      throw error;
    }
  }
  lap(): void {
    this.#tone(1100);
  }
  update(ride: Ride | undefined): void {
    if (
      !this.#finished &&
      ride?.status === "finished" &&
      ride.startedAt === this.#ride &&
      ride.workout !== undefined &&
      ride.workout.seconds !== null &&
      ride.workoutElapsed >= ride.workout.seconds
    ) {
      this.#finished = true;
      this.#tone(1320);
    }
    if ((!this.#sound && !this.#speech) || !ride?.workout || ride.status !== "riding") {
      this.stop();
      return;
    }
    if (this.#ride !== ride.startedAt) {
      this.#finished = false;
      this.#ride = ride.startedAt;
      this.#step = -1;
      this.#preview = this.#last = "";
    }
    const stage = currentStep(ride.workout, ride.workoutElapsed);
    const timed = ride.workout.seconds !== null;
    const remaining = timed ? Math.ceil(stage.remaining) : Infinity;
    const changed = stage.index !== this.#step;
    // A trainer write can delay a transition, but the countdown follows
    // the same workout clock as the display, even during an ERG adjustment.
    if (changed && ride.busy) return;
    if (changed) this.#enter(ride, stage.index, stage.step);
    else if (!ride.busy && this.#intensity !== ride.intensity) {
      this.#intensity = ride.intensity;
      if (ride.controlMode === "erg" && this.#speech && remaining > 8)
        this.#speak(`New target. ${ride.plannedTarget} watts.`);
    }
    if (timed) this.#countdown(ride, stage.index, remaining, ride.workout.steps[stage.index + 1]);
  }

  #enter(ride: Ride, index: number, step: WorkoutStep): void {
    this.#step = index;
    this.#intensity = ride.intensity;
    this.#tone(880);
    if (this.#speech) {
      const description = describeStep(ride, step, ride.plannedTarget);
      if (this.#preview === `${index}:${description}`) this.stop();
      else this.#speak(description);
    }
    this.#preview = this.#last = "";
  }

  #countdown(ride: Ride, index: number, remaining: number, next?: WorkoutStep): void {
    if (remaining > 8) {
      // Extending a step rearms it and cancels any outdated speech.
      if (this.#speech && (this.#preview || this.#last)) this.stop();
      this.#preview = this.#last = "";
      return;
    }
    if (remaining > 3) {
      if (!this.#speech) return;
      const description = next ? describeStep(ride, next) : "Finish line.";
      const preview = `${index + 1}:${description}`;
      if (preview !== this.#preview && remaining >= 6) {
        this.#preview = preview;
        this.#speak(`Up next. ${description}`);
      }
      return;
    }
    const key = `${index}:${remaining}`;
    if (remaining > 0 && key !== this.#last) {
      this.#last = key;
      this.#tone(440);
      if (this.#speech) this.#speak(String(remaining));
    }
  }

  #speak(message: string): void {
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(message));
  }
  stop(): void {
    const browser: Partial<Pick<Window, "speechSynthesis">> = globalThis;
    if (browser.speechSynthesis?.speaking || browser.speechSynthesis?.pending)
      browser.speechSynthesis.cancel();
  }
  #tone(frequency: number): void {
    const audio = this.#audio;
    if (!this.#sound || audio?.state !== "running") return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.035, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.12);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.13);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  }
}
