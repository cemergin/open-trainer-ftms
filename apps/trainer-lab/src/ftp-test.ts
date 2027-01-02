import type { RideRecord, RideSample } from "./ride";
import { createSession } from "./sessions";
import type { Workout } from "./workout";

const protocol = createSession("ftp-test");
const trialName = "20 min time trial";
const trial = protocol.steps.findIndex((step) => step.name === trialName);
const start = protocol.steps.slice(0, trial).reduce((sum, step) => sum + step.seconds, 0);
const duration = 20 * 60;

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
    ({ sources: { power } }) =>
      power.simulator === false &&
      power.source === first.sources.power.source &&
      power.sensorName === first.sources.power.sensorName,
  );
}

function trialAverage(samples: RideSample[]): number | undefined {
  // Ride records the first tick of each second, labelled with the step that
  // just ended. E.g. 2700.2 is recovery and 3900.2 is the last trial sample.
  let next = start + 1;
  let previousMs = start * 1000;
  let work = 0;
  for (const sample of samples) {
    const second = Math.floor(sample.seconds);
    if (sample.seconds <= start || second > start + duration) continue;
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
      second !== next ||
      sample.intervalIndex !== trial ||
      sample.intervalName !== trialName ||
      sample.target !== 0
    )
      return;
    // Weight by actual time between ticks, anchoring both edges to the clock.
    const endMs = Math.round(Math.min(sample.seconds, start + duration) * 1000);
    work += watts * (endMs - previousMs);
    previousMs = endMs;
    next++;
  }
  if (next === start + duration + 1) return work / (duration * 1000);
}

export function ftpResult(
  record: RideRecord,
): { estimate: number; average: number } | { reason: string } | undefined {
  if (record.plan?.sessionId !== "ftp-test") return;
  if (record.simulator) return { reason: "Demo rides cannot measure FTP." };
  if (record.controlMode !== "resistance")
    return { reason: "Use resistance mode to pace the test yourself." };
  if (record.testInterrupted)
    return { reason: "The test was paused or restored. Ride it in one session." };
  if (
    !record.completed ||
    record.seconds !== protocol.seconds ||
    record.workoutElapsed !== protocol.seconds ||
    !standardProtocol(record.plan)
  )
    return { reason: "Complete all 75 minutes without changing or skipping steps." };
  if (!stablePowerSource(record))
    return { reason: "Use one connected power source throughout the test." };
  const average = trialAverage(record.samples);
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
