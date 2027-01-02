import type { RideRecord, RideSample } from "./ride";
import { SIGNAL_WINDOW_MS } from "./ride-signal";
import { createSession } from "./sessions";
import type { Workout } from "./workout";

const protocol = createSession("ftp-test");
const trialName = "20 min time trial";
const trial = protocol.steps.findIndex((step) => step.name === trialName);
const start = protocol.steps.slice(0, trial).reduce((sum, step) => sum + step.seconds, 0);
const duration = 20 * 60;
const end = start + duration;
const hardStart = protocol.steps.slice(0, trial - 2).reduce((sum, step) => sum + step.seconds, 0);

// The hard five-minute effort and its recovery establish the trial conditions.
export function inTestWindow(seconds: number): boolean {
  return seconds >= hardStart && seconds < end;
}

function standardProtocol(plan: Workout): boolean {
  return (
    plan.seconds === protocol.seconds &&
    plan.steps.length === protocol.steps.length &&
    protocol.steps.every((step, index) => {
      const actual = plan.steps[index];
      return (
        actual?.name === step.name &&
        actual.seconds === step.seconds &&
        actual.effort === step.effort &&
        actual.watts === step.watts &&
        actual.endWatts === undefined &&
        actual.cadenceRpm === undefined
      );
    })
  );
}

function stablePowerSource(record: RideRecord): boolean {
  const changes = record.sourceChanges ?? [];
  const first = changes[0];
  if (!first || first.seconds > start || first.sources.power.source === "none") return false;
  return changes.every(
    ({ seconds, sources: { power } }) =>
      seconds > end ||
      (power.simulator === false &&
        power.source === first.sources.power.source &&
        power.sensorName === first.sources.power.sensorName),
  );
}

function trialAverage(samples: RideSample[]): number | "timing" | undefined {
  // Ride records the first tick of each second, labelled with the step that
  // just ended. E.g. 2700.2 is recovery and 3900.2 is the last trial sample.
  let previousSecond = start;
  let previousMs = start * 1000;
  let work = 0;
  for (const sample of samples) {
    const second = Math.floor(sample.seconds);
    if (sample.seconds <= start || second > end) continue;
    const watts = sample.watts;
    if (
      sample.signalBreak ||
      watts === null ||
      !Number.isFinite(watts) ||
      watts < 0 ||
      watts > 32767
    )
      return;
    if (second === start) continue;
    if (
      second <= previousSecond ||
      sample.intervalIndex !== trial ||
      sample.intervalName !== trialName ||
      sample.target !== 0
    )
      return;
    // A late browser tick can miss a bucket even with fresh power. Never
    // bridge a power break or a gap beyond the sensor freshness window.
    const timeMs = Math.round(sample.seconds * 1000);
    if (timeMs - previousMs > SIGNAL_WINDOW_MS) return "timing";
    const endMs = Math.min(timeMs, end * 1000);
    work += watts * (endMs - previousMs);
    previousMs = endMs;
    previousSecond = second;
  }
  return previousSecond === end ? work / (duration * 1000) : "timing";
}

export function ftpResult(
  record: RideRecord,
): { estimate: number; average: number } | { reason: string } | undefined {
  if (record.plan?.sessionId !== "ftp-test") return;
  if (record.simulator) return { reason: "Demo rides cannot measure FTP." };
  if (record.controlMode !== "resistance")
    return { reason: "Use resistance mode to pace the test yourself." };
  if (record.testInterrupted)
    return {
      reason: "The test was paused or restored. Ride continuously from 30:00 through 65:00.",
    };
  if (
    record.seconds < end ||
    record.seconds > (protocol.seconds ?? 0) ||
    record.workoutElapsed !== record.seconds ||
    !standardProtocol(record.plan)
  )
    return { reason: "Finish the timed effort at 65:00 without changing or skipping steps." };
  if (!stablePowerSource(record))
    return { reason: "Keep one power source connected through the trial finish." };
  const average = trialAverage(record.samples);
  if (average === "timing")
    return {
      reason: "The recording clock missed part of the 20-minute effort. Keep the ride tab in view.",
    };
  if (
    average === undefined ||
    record.measuredSeconds === undefined ||
    !(record.measuredSeconds >= duration && record.measuredSeconds <= record.seconds)
  )
    return { reason: "The 20-minute effort needs uninterrupted power readings." };
  const estimate = Math.round(average * 0.95);
  if (estimate < 25 || estimate > 600)
    return { reason: "The estimate falls outside the supported 25–600 W range." };
  return { average: Math.round(average), estimate };
}
