import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RideCoach } from "../src/services/coaching";
import type { Ride } from "../src/ride";

const oscillator = (): Record<string, unknown> => ({
  frequency: { value: 0 },
  connect: vi.fn(() => ({ connect: vi.fn() })),
  start: vi.fn(),
  stop: vi.fn(),
  disconnect: vi.fn(),
});
const createOscillator = vi.fn(oscillator);
const resume = vi.fn(async () => undefined);
const speak = vi.fn<(message: { text: string }) => void>();
const cancel = vi.fn();
let state = "running";
function ride(overrides: Record<string, unknown> = {}): Ride {
  return {
    status: "riding",
    startedAt: "2026-09-27T00:00:00Z",
    busy: false,
    workoutElapsed: 0,
    controlMode: "erg",
    target: 86,
    intensity: 100,
    plannedTarget: 131,
    adjustment: 0,
    trainer: { capabilities: { current: {} } },
    workout: {
      name: "Workout",
      seconds: 20,
      steps: [
        { name: "Warm up", watts: 100, seconds: 10, effort: "easy", cadenceRpm: 80 },
        { name: "Effort", watts: 200, seconds: 10, effort: "hard" },
      ],
    },
    ...overrides,
  } as unknown as Ride;
}
beforeEach(() => {
  vi.clearAllMocks();
  state = "running";
  resume.mockResolvedValue(undefined);
  vi.stubGlobal(
    "AudioContext",
    class {
      get state(): string {
        return state;
      }
      currentTime = 0;
      destination = {};
      resume = resume;
      createOscillator = createOscillator;
      createGain(): Record<string, unknown> {
        return {
          gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
          disconnect: vi.fn(),
        };
      }
    },
  );
  vi.stubGlobal("speechSynthesis", { speak, cancel, speaking: true });
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      constructor(public text: string) {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());
describe("optional interval coaching", () => {
  it("stays silent until explicitly enabled and speaks planned target with cadence", async () => {
    const coach = new RideCoach();
    coach.update(ride());
    expect(speak).not.toHaveBeenCalled();
    await coach.enable(true, true);
    coach.update(ride());
    coach.update(ride());
    expect(speak).toHaveBeenCalledOnce();
    expect(speak.mock.calls[0]?.[0].text).toBe("Warm up. 131 watts. Aim for 80 RPM.");
  });
  it("announces manual intensity edits once without narrating ERG steps or ramps", async () => {
    const coach = new RideCoach();
    await coach.enable(false, true);
    coach.update(ride({ intensity: 95, plannedTarget: 125 }));
    coach.update(ride({ busy: true }));
    expect(speak).toHaveBeenCalledOnce();
    coach.update(ride());
    coach.update(ride({ target: 110 }));
    coach.update(ride({ target: 131, plannedTarget: 132 }));
    expect(speak).toHaveBeenCalledTimes(2);
    expect(speak.mock.calls[1]?.[0].text).toBe("New target. 131 watts.");
  });
  it("only sounds laps and a single timed finish with Audio cues enabled", async () => {
    const coach = new RideCoach();
    coach.lap();
    expect(createOscillator).not.toHaveBeenCalled();
    await coach.enable(true);
    coach.update(ride());
    createOscillator.mockClear();
    coach.lap();
    coach.update(ride({ status: "finished", workoutElapsed: 12 }));
    expect(createOscillator).toHaveBeenCalledOnce();
    const finish = ride({ status: "finished", workoutElapsed: 20 });
    coach.update(finish);
    coach.update(finish);
    expect(createOscillator).toHaveBeenCalledTimes(2);
    expect(
      createOscillator.mock.results.map(
        (item) => (item.value.frequency as { value: number }).value,
      ),
    ).toEqual([1100, 1320]);
  });
  it("speaks intervals without requiring audio support or playing beeps", async () => {
    vi.stubGlobal("AudioContext", undefined);
    const coach = new RideCoach();
    await coach.enable(false, true);
    coach.update(ride());
    for (const workoutElapsed of [2, 2.2, 6, 7, 7.2, 8, 9, 9.5])
      coach.update(ride({ workoutElapsed }));
    expect(speak.mock.calls.map((call) => call[0].text)).toEqual([
      "Warm up. 131 watts. Aim for 80 RPM.",
      "Up next. Effort. 200 watts.",
      "3",
      "2",
      "1",
    ]);
    coach.update(ride({ workoutElapsed: 10, target: 185, plannedTarget: 200 }));
    expect(speak).toHaveBeenCalledTimes(5);
    expect(resume).not.toHaveBeenCalled();
    expect(createOscillator).not.toHaveBeenCalled();
  });
  it("speaks the numbered effort and adjusted target early, even during pending writes", async () => {
    const coach = new RideCoach();
    await coach.enable(false, true);
    const workout = {
      seconds: 120,
      steps: [
        { name: "Recovery 4 of 5", watts: 60, seconds: 60 },
        { name: "Effort 5 of 5", watts: 125, seconds: 60, cadenceRpm: 90 },
      ],
    };
    const tick = (workoutElapsed: number, busy = false): void =>
      coach.update(
        ride({
          workout,
          workoutElapsed,
          intensity: 110,
          adjustment: 5,
          busy,
          plannedTarget: workoutElapsed < 60 ? 72 : 143,
        }),
      );
    tick(0);
    tick(52, true);
    tick(54);
    tick(57, true);
    tick(58);
    tick(59);
    tick(60);
    expect(speak.mock.calls.map((call) => call[0].text)).toEqual([
      "Recovery 4 of 5. 72 watts.",
      "Up next. Effort 5 of 5. 143 watts. Aim for 90 RPM.",
      "3",
      "2",
      "1",
    ]);
  });
  it("rearms an extended interval and corrects a late change at the boundary", async () => {
    const coach = new RideCoach();
    await coach.enable(false, true);
    coach.update(ride());
    coach.update(ride({ workoutElapsed: 2 }));
    coach.update(ride({ workoutElapsed: 7 }));
    const workout = {
      seconds: 80,
      steps: [
        { name: "Warm up", watts: 100, seconds: 70 },
        { name: "Effort", watts: 200, seconds: 10 },
      ],
    };
    coach.update(ride({ workout, workoutElapsed: 7 }));
    coach.update(ride({ workout, workoutElapsed: 62 }));
    coach.update(ride({ workout, workoutElapsed: 67, intensity: 90 }));
    coach.update(ride({ workout, workoutElapsed: 70, intensity: 90, plannedTarget: 180 }));
    expect(speak.mock.calls.slice(1).map((call) => call[0].text)).toEqual([
      "Up next. Effort. 200 watts.",
      "3",
      "Up next. Effort. 200 watts.",
      "3",
      "Effort. 180 watts.",
    ]);
  });
  it("omits watts in terrain previews and never counts down open rides", async () => {
    const coach = new RideCoach();
    await coach.enable(false, true);
    for (const workoutElapsed of [0, 2, 10, 12])
      coach.update(ride({ workoutElapsed, controlMode: "terrain" }));
    expect(speak.mock.calls.map((call) => call[0].text)).toEqual([
      "Warm up. Aim for 80 RPM.",
      "Up next. Effort.",
      "Up next. Finish line.",
    ]);
    speak.mockClear();
    for (const workoutElapsed of [0, 2, 7, 8, 9])
      coach.update(
        ride({
          workoutElapsed,
          startedAt: "free",
          workout: { seconds: null, steps: [{ name: "Free ride", seconds: 10, watts: 100 }] },
        }),
      );
    expect(speak).toHaveBeenCalledOnce();
  });
  it("plays audio cues without requiring speech support", async () => {
    vi.stubGlobal("speechSynthesis", undefined);
    vi.stubGlobal("SpeechSynthesisUtterance", undefined);
    const coach = new RideCoach();
    await coach.enable(true);
    coach.update(ride());
    expect(createOscillator).toHaveBeenCalledTimes(2);
    expect(speak).not.toHaveBeenCalled();
  });
  it("silences an existing audio context when only speech remains enabled", async () => {
    const coach = new RideCoach();
    await coach.enable(true, true);
    coach.update(ride());
    await coach.enable(false, true);
    createOscillator.mockClear();
    coach.update(ride({ workoutElapsed: 7 }));
    coach.update(ride({ workoutElapsed: 10 }));
    expect(speak).toHaveBeenCalledTimes(3);
    expect(createOscillator).not.toHaveBeenCalled();
  });
  it("announces the current interval when speech is enabled after audio cues", async () => {
    const coach = new RideCoach();
    await coach.enable(true);
    coach.update(ride());
    await coach.enable(true, true);
    coach.update(ride());
    coach.update(ride());
    expect(speak).toHaveBeenCalledOnce();
  });
  it.each([
    { speaking: true, pending: false },
    { speaking: false, pending: true },
  ])("cancels speech when disabled while preserving audio cues (%j)", async (speechState) => {
    const coach = new RideCoach();
    await coach.enable(true, true);
    coach.update(ride());
    vi.stubGlobal("speechSynthesis", { speak, cancel, ...speechState });
    cancel.mockClear();
    await coach.enable(true, false);
    expect(cancel).toHaveBeenCalledOnce();
    createOscillator.mockClear();
    coach.update(ride({ workoutElapsed: 10 }));
    expect(createOscillator).toHaveBeenCalledOnce();
    expect(speak).toHaveBeenCalledOnce();
  });
  it("stops all cues when both settings are disabled", async () => {
    const coach = new RideCoach();
    await coach.enable(true, true);
    coach.update(ride());
    await coach.enable(false, false);
    createOscillator.mockClear();
    speak.mockClear();
    coach.update(ride({ workoutElapsed: 10 }));
    expect(createOscillator).not.toHaveBeenCalled();
    expect(speak).not.toHaveBeenCalled();
  });
  it("waits for pending control acknowledgements before announcing the next interval", async () => {
    const coach = new RideCoach();
    await coach.enable(true, true);
    coach.update(ride({ busy: true, workoutElapsed: 10 }));
    expect(speak).not.toHaveBeenCalled();
    coach.update(ride({ target: 185, plannedTarget: 200, workoutElapsed: 10 }));
    expect(speak.mock.calls[0]?.[0].text).toBe("Effort. 200 watts.");
  });
  it("beeps once per countdown second and cancels speech when paused", async () => {
    const coach = new RideCoach();
    await coach.enable(true, true);
    coach.update(ride());
    const before = createOscillator.mock.calls.length;
    coach.update(ride({ workoutElapsed: 7 }));
    coach.update(ride({ workoutElapsed: 7.2 }));
    expect(createOscillator.mock.calls.length).toBe(before + 1);
    coach.update(ride({ status: "paused" }));
    expect(cancel).toHaveBeenCalled();
  });
  it("does not announce power targets in resistance or terrain mode", async () => {
    const coach = new RideCoach();
    await coach.enable(true, true);
    coach.update(ride({ controlMode: "terrain" }));
    expect(speak.mock.calls[0]?.[0].text).not.toContain("watts");
  });
  it("does not keep speaking after audio permission failure", async () => {
    resume.mockRejectedValueOnce(new Error("denied"));
    const coach = new RideCoach();
    await expect(coach.enable(true, true)).rejects.toThrow("denied");
    coach.update(ride());
    expect(speak).not.toHaveBeenCalled();
  });
  it.each(["speechSynthesis", "SpeechSynthesisUtterance"])(
    "rejects spoken cues when %s is unavailable and leaves coaching disabled",
    async (api) => {
      const coach = new RideCoach();
      await coach.enable(true);
      vi.stubGlobal(api, undefined);
      await expect(coach.enable(true, true)).rejects.toThrow("Spoken coaching is unavailable");
      createOscillator.mockClear();
      coach.update(ride());
      expect(speak).not.toHaveBeenCalled();
      expect(createOscillator).not.toHaveBeenCalled();
    },
  );
  it.each(["missing", "suspended"])(
    "rejects unavailable audio and allows speech-only coaching afterward (%s)",
    async (audioState) => {
      if (audioState === "missing") vi.stubGlobal("AudioContext", undefined);
      else state = audioState;
      const coach = new RideCoach();
      await expect(coach.enable(true, true)).rejects.toThrow();
      coach.update(ride());
      expect(speak).not.toHaveBeenCalled();
      await coach.enable(false, true);
      coach.update(ride());
      expect(speak).toHaveBeenCalledOnce();
      expect(createOscillator).not.toHaveBeenCalled();
    },
  );
  it("waits for audio permission before enabling either requested cue", async () => {
    let allowAudio: (() => void) | undefined;
    resume.mockImplementationOnce(() => new Promise<void>((resolve) => (allowAudio = resolve)));
    const coach = new RideCoach();
    const enabling = coach.enable(true, true);
    coach.update(ride());
    expect(speak).not.toHaveBeenCalled();
    expect(createOscillator).not.toHaveBeenCalled();
    allowAudio?.();
    await enabling;
    coach.update(ride());
    expect(speak).toHaveBeenCalledOnce();
  });
});
