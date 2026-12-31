import { EffortGrace } from "./effort";
import { referenceFor } from "./ride-plan";
import { mountRecap } from "./ui/recap";
import { mountTrainingTools } from "./training-tools";
import { supportsMode, usablePowerRange } from "./ride-control";
import { Ride, type RideStatus, type RideRecord } from "./ride";
import {
  createWorkout,
  currentStep,
  formatTime,
  trainerWatts,
  WORKOUT_OPTIONS,
  type WorkoutMode,
  type Workout,
} from "./workout";
import {
  createTrainerConnection,
  bluetoothSupported,
  keepScreenAwake,
  loadRide,
  saveRide,
  rideCsv,
  listRides,
  loadCheckpoint,
  saveCheckpoint,
  exportAllData,
  downloadText,
  type Trainer,
  type RideCheckpoint,
  type ValueRange,
} from "./services";
import { renderFeedback } from "./ui/feedback";
import { mountWorkoutPicker } from "./ui/workout-picker";
import { renderRideHistory } from "./ui/history";
import { renderLiveChart } from "./ui/live-chart";
import { mountWorkoutSpice } from "./ui/workout-spice";
import { renderUpNext } from "./ui/up-next";
import { MAX_INTENSITY, MIN_INTENSITY, workoutTarget } from "./workout-intensity";
import { byId } from "./ui/dom";
import "./style.css";
import "./training.css";
import "./ui/live-chart.css";
import "./ui/up-next.css";
import { mountArcade } from "./ui/arcade";
import "./ui/ride-screen.css";

const ui = {
  connect: byId("connect-real", HTMLButtonElement),
  demo: byId("connect-simulator", HTMLButtonElement),
  disconnect: byId("disconnect", HTMLButtonElement),
  start: byId("start", HTMLButtonElement),
  pause: byId("pause", HTMLButtonElement),
  stop: byId("stop", HTMLButtonElement),
  down: byId("power-down", HTMLButtonElement),
  up: byId("power-up", HTMLButtonElement),
  watts: byId("base-power", HTMLInputElement),
  duration: byId("duration", HTMLSelectElement),
  options: byId("workout-options", HTMLFieldSetElement),
  profile: byId("workout-profile"),
  summary: byId("summary"),
  newRide: byId("new-ride", HTMLButtonElement),
};
mountWorkoutPicker(ui.options);
let historyRecords = listRides();
let recovery = loadCheckpoint();
let historyKey = "";
let trainer: Trainer | undefined;
let ride: Ride | undefined;
let connecting = false;
let appError = "";
let previousRecord = loadRide();
let savedAt = 0;
let savedStatus = "";
let savedToDevice = true;
let archivedRideId: string | undefined;
let profileKey = "";
const supportsBluetooth = bluetoothSupported();
byId("browser-help").hidden = supportsBluetooth;
const spice = mountWorkoutSpice(mode, render);
const updateArcade = mountArcade(render);
const updateRecap = mountRecap();
let grace = new EffortGrace();
const training = mountTrainingTools({
  run: act,
  runRide: (operation) =>
    act(async () => {
      await operation();
      persistRide(true);
    }),
  selectedWorkout,
  refresh: render,
  reload: () => {
    if (trainer && ride?.status === "finished") {
      const simulator = ride.simulator;
      ride.dispose();
      ride = newRide(trainer, simulator);
      savedAt = 0;
      savedStatus = "";
    }
    historyRecords = listRides();
    recovery = loadCheckpoint();
    previousRecord = loadRide();
    historyKey = "";
    training.refreshStorage();
    render();
  },
});
training.refreshStorage();
function newRide(trainer: Trainer, simulator: boolean): Ride {
  grace = new EffortGrace();
  return new Ride(
    trainer,
    simulator,
    Date.now,
    (value) => training.sensors.applyToTelemetry(value, simulator),
    () => training.sensors.sourceSnapshot(simulator),
  );
}

function text(id: string, value: string): void {
  const element = byId(id);
  if (element.textContent !== value) element.textContent = value;
}
function mode(): WorkoutMode {
  const selected = document.querySelector<HTMLInputElement>('input[name="workout"]:checked')?.value;
  return WORKOUT_OPTIONS.find((option) => option.id === selected)?.id ?? "endurance";
}
function automaticTarget(): number {
  return referenceFor(mode(), historyRecords);
}
function selectedWorkout(): Workout {
  if (training.customWorkout) return training.customWorkout;
  const watts =
    training.options.controlMode !== "erg" || ui.watts.value.trim() === ""
      ? automaticTarget()
      : ui.watts.valueAsNumber;
  return spice.apply(
    createWorkout(mode(), Number(ui.duration.value), watts),
    mode(),
    training.options.controlMode ?? "erg",
  );
}
function previewPowerRange(): ValueRange | undefined {
  const range = trainer?.capabilities.current?.powerRange;
  return usablePowerRange(range) ? range : undefined;
}

function previewWorkout(): Workout {
  try {
    return selectedWorkout();
  } catch {
    return createWorkout(mode(), Number(ui.duration.value), 100);
  }
}

function showRecoveredWorkout(): void {
  const workout = ride?.workout;
  if (!workout) return;
  spice.restore(workout);
  ui.watts.value = workout.referenceWatts === undefined ? "" : String(workout.referenceWatts);
  const sources = ride?.record().sourceChanges?.at(-1)?.sources;
  if (sources)
    for (const metric of ["power", "cadence", "heartRate"] as const)
      training.sensors.selectSource(metric, sources[metric].source);
  const selected = WORKOUT_OPTIONS.find((option) =>
    workout.spice ? option.id === workout.spice.mode : option.name === workout.name,
  );
  if (selected) {
    const input = ui.options.querySelector<HTMLInputElement>(`input[value="${selected.id}"]`);
    if (input) input.checked = true;
  }
  const minutes = String((workout.seconds ?? 0) / 60);
  if ([...ui.duration.options].some((option) => option.value === minutes))
    ui.duration.value = minutes;
  window.scrollTo(0, 0);
}

function restoreCurrent(current: Ride, expected: RideCheckpoint): void {
  const fresh = loadCheckpoint();
  if (fresh?.savedAt !== expected.savedAt || fresh.record.startedAt !== expected.record.startedAt) {
    recovery = fresh;
    historyRecords = listRides();
    throw new Error(
      "Your saved ride changed in another tab. Review the latest ride before continuing.",
    );
  }
  current.restore(fresh.workout, fresh.record, fresh.adjustment);
  savedAt = current.elapsed;
  savedStatus = "paused";
  showRecoveredWorkout();
}

async function connect(simulator: boolean, recover?: RideCheckpoint): Promise<void> {
  if (connecting || trainer?.connection.current === "ready") return;
  connecting = true;
  appError = "";
  persistRide(true);
  savedAt = 0;
  savedStatus = "";
  ride?.dispose();
  try {
    // connect() stays in this click's activation so Chrome can open its Bluetooth chooser.
    const next = createTrainerConnection(simulator);
    trainer = next;
    ride = newRide(next, simulator);
    const pending = next.connect();
    render();
    const capabilities = await pending;
    if (recover) restoreCurrent(ride, recover);
    if (!supportsMode(capabilities, training.options.controlMode ?? "erg"))
      appError = "Connected. Select a ride mode supported by this trainer before starting.";
  } catch (error) {
    appError =
      error instanceof Error && error.name === "NotFoundError"
        ? "No trainer selected. Power it on, close other trainer apps, and try Connect trainer again."
        : `${error instanceof Error ? error.message : String(error)} Check Bluetooth permission and close other trainer apps, then try again.`;
  } finally {
    connecting = false;
    render();
  }
}

async function act(operation: () => void | Promise<void>): Promise<void> {
  appError = "";
  try {
    const pending = operation();
    render();
    await pending;
  } catch (error) {
    appError = error instanceof Error ? error.message : String(error);
  }
  render();
}

function hasUnresolvedRecovery(): boolean {
  return recovery !== null && recovery.record.startedAt !== ride?.startedAt;
}

function actionHint(status: RideStatus, active: boolean, connected: boolean): string {
  if (hasUnresolvedRecovery())
    return "Recover your unfinished ride, or keep it as a past ride before starting another.";
  if (status === "interrupted") return "Disconnect and reconnect before your next ride.";
  if (status === "finished") {
    if (!ride?.elapsed) return "Ready for another try.";
    return savedToDevice ? "Your ride is saved below." : "Download your ride below to keep it.";
  }
  if (ride?.busy) return "Waiting for the trainer…";
  if (status === "paused") return "Paused · resume when ready";
  if (active) return document.fullscreenElement ? "Autosave on" : "Esc to pause · autosave on";
  return connected ? "Start pedaling, then start your ride." : "Connect your trainer to begin.";
}

function render(): void {
  const connected = trainer?.connection.current === "ready";
  const active = ride?.active ?? false;
  const status = ride?.status ?? "ready";
  const ended = status === "finished" || status === "interrupted";
  persistRide();
  const workout = ride?.workout ?? previewWorkout();
  const elapsed = ride?.elapsed ?? 0;
  const workoutElapsed = ride?.workoutElapsed ?? elapsed;
  const stage = currentStep(workout, workoutElapsed);
  const controlMode = ride?.workout ? ride.controlMode : (training.options.controlMode ?? "erg");
  const intensity = ride?.intensity ?? 100;
  const telemetry = connected ? ride?.telemetry : null;
  const target = ride?.workout ? ride.target : trainerWatts(stage.step.watts, previewPowerRange());
  document.body.classList.toggle("riding", active);
  if (ended !== document.body.classList.contains("ended")) window.scrollTo(0, 0);
  document.body.classList.toggle("ended", ended);
  updateArcade(ride);
  ui.connect.hidden = connected;
  ui.demo.hidden = connected;
  ui.connect.disabled = connecting || !supportsBluetooth;
  ui.demo.disabled = connecting;
  ui.disconnect.hidden = !connected;
  ui.disconnect.disabled = active || Boolean(ride?.busy);
  byId("demo-badge").hidden = !ride?.simulator || !connected;
  byId("connection-dot").classList.toggle("connected", connected);
  text(
    "device-name",
    connecting
      ? "Finding your trainer…"
      : connected
        ? (trainer?.deviceName ?? "FTMS trainer")
        : "Trainer offline",
  );
  text(
    "connection-detail",
    connected
      ? ride?.simulator
        ? "Simulated speed, power and cadence"
        : trainer?.capabilities.current?.supportsPowerTarget
          ? "Bluetooth connected · ERG power control"
          : "Bluetooth connected · ERG unavailable"
      : "Bluetooth FTMS · Chrome or Edge",
  );
  text(
    "ride-state",
    {
      ready: "STANDBY",
      starting: "STARTING",
      riding: "● RIDING",
      paused: "PAUSED",
      stopping: "STOPPING",
      finished: ride?.elapsed && savedToDevice ? "SAVED" : "ENDED",
      interrupted: "INTERRUPTED",
    }[status],
  );
  byId("ride-state").classList.toggle("live", status === "riding");
  text(
    "ride-label",
    active
      ? workout.name.toUpperCase()
      : ended
        ? "FINISH LINE"
        : document.body.classList.contains("arcade")
          ? "SUNSET CIRCUIT"
          : "WORKOUT PREVIEW",
  );
  text(
    "step-name",
    ended
      ? status === "interrupted"
        ? "Let’s check the connection."
        : "That’s your ride."
      : active
        ? stage.step.name
        : workout.name,
  );
  text(
    "step-count",
    active
      ? workout.seconds === null
        ? "NO FINISH LINE"
        : `INTERVAL ${stage.index + 1} / ${workout.steps.length}`
      : ended
        ? workout.name
        : workout.seconds === null
          ? "Open ride"
          : `${workout.steps.length} intervals · ${Math.round(workout.seconds / 60)} min`,
  );
  text(
    "power",
    telemetry?.instantaneousPowerWatts === undefined
      ? "—"
      : String(Math.round(telemetry.instantaneousPowerWatts)),
  );
  text(
    "cadence",
    telemetry?.instantaneousCadenceRpm === undefined
      ? "—"
      : String(Math.round(telemetry.instantaneousCadenceRpm)),
  );
  text(
    "power-caption",
    ride?.simulator && connected
      ? "Simulated power · demo mode"
      : connected && !telemetry
        ? "Waiting for fresh trainer data…"
        : training.sensors.state.current.sources.power === "external"
          ? "Power from your selected external sensor"
          : training.sensors.state.current.sources.power === "none"
            ? "Power source is off"
            : "Live from your trainer",
  );
  const controlTarget =
    controlMode === "erg"
      ? intensity
      : ride?.workout
        ? ride.controlTarget
        : controlMode === "terrain"
          ? 0
          : 5;
  text(
    "control-label",
    controlMode === "erg"
      ? "WORKOUT INTENSITY"
      : controlMode === "terrain"
        ? "ROAD GRADE"
        : "RESISTANCE",
  );
  const targetUnit = controlMode === "resistance" ? "level" : "%";
  text("control-unit", targetUnit);
  text("target", String(controlTarget));
  byId("target-detail").hidden = byId("intensity-help").hidden = controlMode !== "erg";
  text("target-detail", `Target ${target} W`);
  text(
    "intensity-help",
    workout.referenceWatts
      ? `Reference ${workout.referenceWatts} W · scales the whole workout`
      : "Scales every target in your workout.",
  );
  const autoPause = ride?.autoPauseSeconds ?? null;
  byId("auto-pause").hidden = autoPause === null;
  text("auto-pause-countdown", autoPause === 0 ? "Pausing…" : `${autoPause ?? 20}s`);
  renderFeedback(
    telemetry?.instantaneousPowerWatts,
    controlMode === "erg" ? target : 0,
    telemetry?.instantaneousSpeedKph,
    status === "riding",
    status === "riding" && controlMode === "erg" && grace.update(elapsed, target),
  );
  if (controlMode !== "erg") {
    text("feedback-label", controlMode === "terrain" ? "Follow the road" : "Find your effort");
    text(
      "feedback-guidance",
      controlMode === "terrain"
        ? "Shift gears with the grade. Power follows your effort."
        : "Adjust resistance, gears, and cadence to set your effort.",
    );
  }
  byId("ride-feedback").classList.toggle("no-power-target", controlMode !== "erg");
  text("elapsed", formatTime(Math.floor(elapsed)));
  text("total-time", workout.seconds === null ? "elapsed" : `/ ${formatTime(workout.seconds)}`);
  text("remaining", formatTime(stage.remaining));
  text("remaining-label", workout.seconds === null ? "YOUR PACE" : "INTERVAL LEFT");
  const next = workout.steps[stage.index + 1];
  text(
    "next-step",
    next
      ? `next: ${next.name.toLowerCase()}`
      : workout.seconds === null
        ? "ride as long as you like"
        : "finish feeling good",
  );
  renderUpNext(
    workout,
    workoutElapsed,
    status,
    controlMode,
    intensity,
    ride?.adjustment ?? 0,
    previewPowerRange(),
  );
  ui.start.hidden = (active && status !== "paused") || ended;
  ui.start.disabled =
    !connected ||
    hasUnresolvedRecovery() ||
    !supportsMode(trainer?.capabilities.current, controlMode) ||
    training.sensors.hasMixedSources(ride?.simulator ?? false) ||
    Boolean(ride?.busy) ||
    !ui.watts.checkValidity();
  ui.start.textContent = status === "paused" ? "Resume ride →" : "Start ride →";
  ui.pause.hidden = status !== "riding";
  ui.pause.disabled = false;
  ui.stop.hidden = !active;
  ui.stop.disabled = status === "stopping";
  ui.stop.textContent = status === "stopping" ? "Stopping…" : "■ End ride";
  ui.up.disabled = ui.down.disabled = !["riding", "paused"].includes(status) || Boolean(ride?.busy);
  if (controlMode === "erg") {
    ui.down.disabled ||= intensity <= MIN_INTENSITY;
    ui.up.disabled ||= intensity >= MAX_INTENSITY;
  }
  const targetStep =
    controlMode === "erg"
      ? 5
      : controlMode === "terrain"
        ? 0.5
        : Math.max(1, trainer?.capabilities.current?.resistanceRange?.increment ?? 1);
  const changeLabel =
    controlMode === "erg"
      ? "workout intensity by 5 percentage points"
      : `target by ${targetStep} ${targetUnit}`;
  ui.down.setAttribute("aria-label", `Decrease ${changeLabel}`);
  ui.up.setAttribute("aria-label", `Increase ${changeLabel}`);
  const stepLabel = document.querySelector(".target-controls span");
  if (stepLabel)
    stepLabel.textContent = controlMode === "erg" ? "5%" : `${targetStep} ${targetUnit}`;
  ui.options.disabled = status !== "ready";
  ui.watts.disabled =
    status !== "ready" || controlMode !== "erg" || Boolean(training.customWorkout);
  byId("power-setting").hidden = controlMode !== "erg";
  byId("target-help").hidden = controlMode !== "erg";
  ui.duration.disabled = status !== "ready" || mode() === "free";
  spice.update(workout, mode(), controlMode, status !== "ready", Boolean(training.customWorkout));
  const invalidWatts = !ui.watts.checkValidity();
  text(
    "action-hint",
    invalidWatts
      ? "Choose 25–600 W in 5 W steps, or clear for Auto."
      : actionHint(status, active, connected),
  );
  text(
    "workout-duration",
    workout.seconds === null
      ? `OPEN ENDED · ${controlMode.toUpperCase()}`
      : `${Math.round(workout.seconds / 60)} MIN · ${controlMode.toUpperCase()}`,
  );
  text(
    "profile-end",
    workout.seconds === null ? "YOUR CALL" : `${Math.round(workout.seconds / 60)} MIN`,
  );
  text(
    "target-help",
    ui.watts.value.trim() === ""
      ? `Auto · ${automaticTarget()} W reference. Adjust intensity as you ride.`
      : "Your reference sets power at 100% intensity.",
  );
  byId("clear-custom").hidden = byId("custom-workout").hidden = !training.customWorkout;
  renderProfile(workout, stage.index, workoutElapsed, active);
  if (active) renderLiveChart(ride?.samples ?? [], elapsed, controlMode, status);
  text("distance", `${(ride?.distanceKm ?? 0).toFixed(2)} km`);
  text("average", `${ride?.averagePower ?? "—"} W`);
  text("work", `${(ride?.workKj ?? 0).toFixed(1)} kJ`);
  const error =
    [
      appError,
      ride?.error,
      connected &&
      controlMode === "erg" &&
      !usablePowerRange(trainer?.capabilities.current?.powerRange)
        ? "Trainer power range is outside the supported 0–600 W. Choose another ride control."
        : "",
      training.sensors.hasMixedSources(ride?.simulator ?? false)
        ? "Selected sensors and trainer must both use demo data or both use real Bluetooth data. Change the sensor source before riding."
        : "",
      !savedToDevice
        ? "Ride not saved. Check other ride tabs and available storage. Download the CSV when you finish."
        : "",
    ].find((value) => value) ?? "";
  byId("message").hidden = !error;
  text("message", error);
  renderSummary(ended);
  renderSavedRides(active);
  void keepScreenAwake(active);
  training.update(ride, trainer, historyRecords);
}

function renderProfile(
  workout: ReturnType<typeof createWorkout>,
  index: number,
  elapsed: number,
  active: boolean,
): void {
  const erg =
    (ride?.workout ? ride.controlMode : (training.options.controlMode ?? "erg")) === "erg";
  const adjustment = erg ? (ride?.adjustment ?? 0) : 0;
  const intensity = erg ? (ride?.intensity ?? 100) : 100;
  const key = JSON.stringify([workout, adjustment, intensity, erg, previewPowerRange()]);
  if (key !== profileKey) {
    profileKey = key;
    ui.profile.replaceChildren();
    const powers = workout.steps.map((step) => ({
      start: workoutTarget(step.watts, intensity, adjustment, previewPowerRange()),
      end: workoutTarget(step.endWatts ?? step.watts, intensity, adjustment, previewPowerRange()),
    }));
    const labels = powers.map(({ start, end }) =>
      start === end ? `${start} W` : `${start} → ${end} W`,
    );
    const peakPower = Math.max(...powers.flatMap(({ start, end }) => [start, end]));
    const max = Math.max(100, peakPower);
    text(
      "preview-stats",
      erg ? `${powers[0]?.start} W start · ${peakPower} W peak` : "Follow the cadence cues",
    );
    workout.steps.forEach((step, i) => {
      const bar = document.createElement("div");
      bar.className = `profile-block ${step.effort}`;
      bar.style.flex = String(Number.isFinite(step.seconds) ? step.seconds : 1);
      const power = powers[i];
      if (power === undefined) throw new Error("Missing workout power.");
      const peak = Math.max(power.start, power.end);
      bar.style.height = `${erg ? Math.max(12, (peak / max) * 100) : 70}%`;
      if (erg && power.start !== power.end)
        bar.style.clipPath = `polygon(0 ${100 - (100 * power.start) / peak}%, 100% ${100 - (100 * power.end) / peak}%, 100% 100%, 0 100%)`;
      bar.title = `${step.name}${erg ? `: ${labels[i]}` : ""}${Number.isFinite(step.seconds) ? ` · ${formatTime(step.seconds)}` : ""}`;
      ui.profile.append(bar);
    });
    const marker = document.createElement("span");
    marker.className = "profile-marker";
    ui.profile.append(marker);
    ui.profile.setAttribute(
      "aria-label",
      workout.steps
        .map((step, i) => `${step.name}${erg ? `, ${labels[i]}` : `, ${formatTime(step.seconds)}`}`)
        .join("; "),
    );
  }
  ui.profile.querySelectorAll(".profile-block").forEach((bar, i) => {
    bar.classList.toggle("current", active && i === index);
    bar.classList.toggle("done", i < index);
  });
  const marker = ui.profile.querySelector<HTMLElement>(".profile-marker");
  if (!marker) throw new Error("Missing workout progress marker.");
  marker.hidden = !ride?.workout || workout.seconds === null;
  marker.style.left = `${Math.min(100, (elapsed / (workout.seconds ?? 1)) * 100)}%`;
}

function persistRide(force = false): void {
  if (
    !ride?.startedAt ||
    hasUnresolvedRecovery() ||
    !ride.workout ||
    ride.elapsed <= 0 ||
    (savedToDevice && savedStatus === "finished" && ride.status === "finished") ||
    (!force && ride.elapsed - savedAt < 5 && savedStatus === ride.status)
  )
    return;
  previousRecord = ride.record();
  savedAt = ride.elapsed;
  savedStatus = ride.status;
  const reachedEnd = ride.workout.seconds !== null && ride.workoutElapsed >= ride.workout.seconds;
  if (ride.status === "finished" || reachedEnd || ride.startedAt === archivedRideId) {
    savedToDevice = saveRide(previousRecord, recovery?.savedAt);
    if (savedToDevice) recovery = loadCheckpoint();
  } else {
    const checkpoint = {
      version: 1 as const,
      workout: ride.workout,
      record: previousRecord,
      adjustment: ride.adjustment,
      savedAt: new Date(
        Math.max(Date.now(), recovery ? Date.parse(recovery.savedAt) + 1 : 0),
      ).toISOString(),
    };
    savedToDevice = saveCheckpoint(checkpoint, recovery?.savedAt);
    if (savedToDevice) recovery = checkpoint;
  }
  historyRecords = listRides();
}
function downloadRide(record: RideRecord): void {
  downloadText(
    rideCsv(record),
    `open-trainer-${record.simulator ? "demo-" : ""}${record.startedAt.replaceAll(":", "-")}.csv`,
    "text/csv;charset=utf-8",
  );
}
function renderSavedRides(active: boolean): void {
  const card = byId("recovery");
  card.hidden = !recovery || active;
  if (recovery) {
    text(
      "recovery-detail",
      `${recovery.record.simulator ? "Demo · " : ""}${recovery.workout.name} · ${formatTime(Math.floor(recovery.record.seconds))} recorded. Reconnect, then resume when ready.`,
    );
    byId("restore-ride", HTMLButtonElement).disabled =
      connecting || (trainer?.connection.current === "ready" && ride?.status === "interrupted");
  }
  const key = JSON.stringify(
    historyRecords.map((record) => [record.startedAt, record.seconds, record.completed]),
  );
  if (key !== historyKey) {
    historyKey = key;
    renderRideHistory(byId("ride-history"), historyRecords, downloadRide, training);
    training.refreshStorage();
  }
}
function renderSummary(ended: boolean): void {
  if (ended && ui.summary.nextElementSibling !== document.querySelector(".ride-grid"))
    document.querySelector(".ride-grid")?.before(ui.summary);
  if (!ended && ui.summary.nextElementSibling === document.querySelector(".ride-grid"))
    document.querySelector(".history-panel")?.before(ui.summary);
  ui.summary.hidden = (!previousRecord && ride?.status !== "finished") || Boolean(ride?.active);
  ui.newRide.hidden = ride?.status !== "finished";
  const hasRecord = previousRecord && (!ended || ride?.startedAt === previousRecord.startedAt);
  byId("download").hidden = !hasRecord;
  byId("review-result").hidden = !hasRecord;
  updateRecap(ended && hasRecord ? (previousRecord ?? undefined) : undefined);
  if (!previousRecord || !hasRecord) {
    text("summary-label", "NO RIDE DATA RECORDED");
    text("summary-title", "Ready for another try.");
    text("summary-detail", "This attempt ended before ride data was recorded.");
    return;
  }
  const record = previousRecord;
  const currentRecord = ended && record.startedAt === ride?.startedAt;
  text(
    "summary-label",
    savedToDevice ? "SAVED ON THIS DEVICE" : "DOWNLOAD TO KEEP THIS RIDE · SAVE FAILED",
  );
  text(
    "summary-title",
    currentRecord
      ? record.simulator
        ? "Demo results"
        : record.completed
          ? "Workout complete"
          : "Ride summary"
      : "Your last saved ride",
  );
  text(
    "summary-detail",
    `${record.simulator ? "Simulator · " : ""}${record.name} · ${formatTime(Math.floor(record.seconds))} · ${record.averagePower ?? "—"} W average · ${record.distanceKm.toFixed(2)} km · ${record.completed ? "Workout complete" : "Partial ride"}`,
  );
}

byId("review-result").addEventListener("click", () => {
  if (previousRecord) training.analyze(previousRecord);
});
ui.connect.addEventListener("click", () => void connect(false));
ui.demo.addEventListener("click", () => void connect(true));
ui.disconnect.addEventListener(
  "click",
  () =>
    void act(async () => {
      await trainer?.disconnect();
    }),
);
ui.start.addEventListener("click", () => {
  const currentRide = ride;
  if (
    !currentRide ||
    hasUnresolvedRecovery() ||
    !ui.watts.reportValidity() ||
    training.sensors.hasMixedSources(currentRide.simulator)
  )
    return;
  const beginning = currentRide.status === "ready";
  if (!beginning && recovery) {
    const fresh = loadCheckpoint();
    if (
      fresh?.savedAt !== recovery.savedAt ||
      fresh.record.startedAt !== recovery.record.startedAt
    ) {
      appError =
        "This ride changed in another tab. End this session and reload to see the latest version.";
      render();
      return;
    }
  }
  void act(() =>
    currentRide.status === "paused"
      ? currentRide.resume()
      : currentRide.start(selectedWorkout(), training.options),
  );
  if (beginning) window.scrollTo(0, 0);
});
ui.pause.addEventListener(
  "click",
  () =>
    void act(async () => {
      await ride?.pause();
    }),
);
ui.stop.addEventListener(
  "click",
  () =>
    void act(async () => {
      await ride?.finish();
    }),
);
ui.down.addEventListener(
  "click",
  () =>
    void act(async () => {
      if (ride?.controlMode === "erg") await ride.adjustIntensity(-5);
      else await ride?.adjust(-5);
      persistRide(true);
    }),
);
ui.up.addEventListener(
  "click",
  () =>
    void act(async () => {
      if (ride?.controlMode === "erg") await ride.adjustIntensity(5);
      else await ride?.adjust(5);
      persistRide(true);
    }),
);
ui.newRide.addEventListener("click", () => {
  if (!trainer || ride?.status !== "finished") return;
  persistRide(true);
  const simulator = ride.simulator;
  ride.dispose();
  ride = newRide(trainer, simulator);
  savedAt = 0;
  savedStatus = "";
  appError = "";
  render();
});
for (const element of [ui.options, ui.duration, ui.watts])
  element.addEventListener("input", () => {
    training.clearCustom();
    render();
  });
byId("download").addEventListener("click", () => {
  if (previousRecord) downloadRide(previousRecord);
});
byId("export-data").addEventListener(
  "click",
  () =>
    void act(() => {
      persistRide(true);
      if (!savedToDevice && previousRecord) {
        downloadRide(previousRecord);
        appError =
          "Browser storage could not save the latest ride, so its current CSV download was started instead. The full JSON backup is unavailable until saving works again.";
        return;
      }
      downloadText(
        exportAllData(),
        `open-trainer-backup-${new Date().toISOString().slice(0, 10)}.json`,
        "application/json",
      );
    }),
);
byId("restore-ride").addEventListener("click", () => {
  const checkpoint = recovery;
  if (!checkpoint) return;
  if (trainer?.connection.current !== "ready") {
    void connect(checkpoint.record.simulator, checkpoint);
    return;
  }
  const currentRide = ride;
  if (currentRide?.status !== "ready" || currentRide.simulator !== checkpoint.record.simulator) {
    appError = "Disconnect this trainer first, then choose Connect to recover.";
    render();
    return;
  }
  void act(() => {
    restoreCurrent(currentRide, checkpoint);
  });
});
byId("archive-recovery").addEventListener("click", () => {
  if (!recovery || ride?.active) return;
  if (saveRide(recovery.record, recovery.savedAt)) {
    archivedRideId = recovery.record.startedAt;
    recovery = loadCheckpoint();
    historyRecords = listRides();
  } else appError = "Could not update browser storage. Export a backup to keep your data.";
  render();
});
byId("fullscreen").addEventListener(
  "click",
  () =>
    void act(async () => {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }),
);
byId("lab-link").addEventListener("click", (event) => {
  if (ride?.active) {
    event.preventDefault();
    appError = "End your ride before opening Trainer Lab.";
    render();
  }
});
document.addEventListener("keydown", (event) => {
  const currentRide = ride;
  if (
    event.key === "Escape" &&
    currentRide?.status === "riding" &&
    !(
      event.target instanceof HTMLElement &&
      event.target.closest("input,select,textarea,[contenteditable]")
    ) &&
    !document.fullscreenElement &&
    !event.repeat
  ) {
    event.preventDefault();
    void act(() => currentRide.pause());
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") persistRide(true);
  void keepScreenAwake(ride?.active ?? false);
});
window.addEventListener("pagehide", () => persistRide(true));
window.addEventListener("beforeunload", (event) => {
  if (ride?.active) {
    persistRide(true);
    event.preventDefault();
  }
});
setInterval(() => {
  void ride?.tick().then(render);
  if (!ride) render();
}, 250);
render();
