import type { Ride } from "../ride";
import { currentStep } from "../workout";
export class RideCoach {
  #audio: AudioContext | undefined;
  #sound = false;
  #speech = false;
  #last = "";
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
      if (startSpeech) this.#step = -1;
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
    if (ride.busy) return;
    const stage = currentStep(ride.workout, ride.workoutElapsed);
    if (this.#ride !== ride.startedAt) {
      this.#finished = false;
      this.#ride = ride.startedAt;
      this.#step = -1;
      this.#last = "";
    }
    // Planned power includes intensity and trainer limits. The acknowledged
    // setpoint can lag it while ERG eases in or holds for missing cadence.
    const changedStep = stage.index !== this.#step;
    const changedIntensity = ride.controlMode === "erg" && ride.intensity !== this.#intensity;
    this.#intensity = ride.intensity;
    if (changedStep || changedIntensity) {
      this.#step = stage.index;
      if (changedStep) this.#tone(880);
      if (this.#speech && typeof speechSynthesis !== "undefined") {
        speechSynthesis.cancel();
        const target = ride.controlMode === "erg" ? ` ${ride.plannedTarget} watts.` : "";
        const cadence =
          changedStep && stage.step.cadenceRpm ? ` Aim for ${stage.step.cadenceRpm} RPM.` : "";
        speechSynthesis.speak(
          new SpeechSynthesisUtterance(
            `${changedStep ? stage.step.name : "New target"}.${target}${cadence}`,
          ),
        );
      }
    }
    const remaining = Math.ceil(stage.remaining);
    const key = `${stage.index}:${remaining}`;
    if (remaining > 0 && remaining <= 3 && key !== this.#last) {
      this.#last = key;
      this.#tone(440);
    }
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
