import { mountTrainerLink } from "./ui/trainer-link";
import { mountDashboard } from "./ui/dashboard";
import { mountProgress } from "./ui/progress";
import { referenceFor, projectedDuration } from "./ride-plan";
import { findRoute } from "./routes";
import { mountRiderSettings } from "./ui/rider-settings";
import { mountShare } from "./ui/share";
import { mountEffortRating, mountRecap, summaryCopy, mountFinish } from "./ui/recap";
import { mountTrainingTools } from "./training-tools";
import { supportsMode, usablePowerRange, type RideControlMode } from "./ride-control";
import { Ride, type RideStatus, type RideRecord } from "./ride";
import {
  createWorkout,
  currentStep,
  formatTime,
  WORKOUT_OPTIONS,
  type WorkoutMode,
  type Workout,
} from "./workout";
import {
  createTrainerConnection,
  bluetoothSupported,
  keepScreenAwake,
  rateRide,
  loadRide,
  fullRide,
  initializeRideArchive,
  checkRideArchive,
  loadWeek,
  onWeekChange,
  saveRide,
  saveRideExit,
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
import { renderInstruments } from "./ui/instruments";
import { profileBar } from "./ui/workout-profile";
import { isSessionId } from "./sessions";
import { mountSessions } from "./ui/sessions";
import { mountWeek, updateToday } from "./ui/week";
import { mountPlanPage } from "./ui/plan-page";
import {
  matchesPlan,
  slotKey,
  shortDate,
  plannedWeek,
  recordedWeek,
  pinnedRide,
} from "./week-calendar";
import type { PlannedRide } from "./training-week";
import { mountInlineFinder, mountRideFinder } from "./ui/ride-finder";
import { mountWorkoutPicker, selectPreset } from "./ui/workout-picker";
import { checkAnalysis } from "./ui/ride-analysis";
import { openRecording } from "./ui/workout-log";
import { renderRideHistory } from "./ui/history";
import { renderLiveChart } from "./ui/live-chart";
import { mountWorkoutSpice } from "./ui/workout-spice";
import { renderUpNext } from "./ui/up-next";
import { INTENSITY_STEP, workoutTarget } from "./workout-intensity";
import { byId, text } from "./ui/dom";
import "./style.css";
import "./training.css";
import "./ui/live-chart.css";
import "./ui/up-next.css";
import { mountArcade } from "./ui/arcade";
import "./ui/ride-screen.css";
import "./ui/finish.css";
import "./ui/kit-editor.css";
import { mountImmersive } from "./ui/immersive";

const ui = {
  connect: byId("connect-real", HTMLButtonElement),
  demo: byId("connect-simulator", HTMLButtonElement),
  guide: byId("guided-demo", HTMLButtonElement),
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
const archiveReady = await initializeRideArchive();
mountShare();
const riderSettings = mountRiderSettings(ui.watts, render);
mountWorkoutPicker(ui.options, ui.duration);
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
let savedToDevice = archiveReady;
let saving: Promise<void> | undefined;
let archivedRideId: string | undefined;
let profileKey = "";
let profileStage = "";
const supportsBluetooth = bluetoothSupported();
const spice = mountWorkoutSpice(mode, render);
const updateLink = mountTrainerLink();
const updateArcade = mountArcade(render, () => training.lap());
const updateImmersive = mountImmersive();
const updateRecap = mountRecap();
const updateFinish = mountFinish();
function refreshRecords(): void {
  historyRecords = listRides();
  const updated = historyRecords.find((r) => r.startedAt === previousRecord?.startedAt);
  if (previousRecord && updated?.seconds === previousRecord.seconds) {
    // The archive keeps summaries in memory. Preserve the just-finished trace for the recap.
    previousRecord = previousRecord.samples.length
      ? { ...updated, samples: previousRecord.samples }
      : updated;
  }
  render();
}
async function saveEffort(record: RideRecord, rating: number | undefined): Promise<boolean> {
  if (ride?.active || saving || !(await rateRide(record.startedAt, rating))) return false;
  refreshRecords();
  return true;
}
const updateRating = mountEffortRating(saveEffort);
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
const updateFinder = mountInlineFinder(
  ui.options,
  ui.duration,
  presetWorkout,
  training.chooseWorkout,
  render,
);
const sessions = mountSessions(training.chooseWorkout, render);
mountRideFinder(ui.options, ui.duration, presetWorkout, training.chooseWorkout, sessions.select);
let planned: { day: PlannedRide; monday: string; slot: string } | undefined;
function checkPlannedRide(): void {
  if (!planned) return;
  const { monday, slot } = planned;
  try {
    const week = loadWeek(monday);
    if (!week?.days.some((day) => day.type === "ride" && slotKey(monday, day) === slot))
      planned = undefined;
  } catch {
    // A missing or unreadable schedule must not prevent a standalone ride.
    planned = undefined;
  }
}
onWeekChange(checkPlannedRide);
function setupAvailable(): boolean {
  return (
    !ride?.active &&
    !saving &&
    !hasUnresolvedRecovery() &&
    !connecting &&
    ride?.status !== "interrupted"
  );
}
mountDashboard();
function viewRecording(id: string): void {
  closePlan();
  openRecording(id);
}
function viewWeek(monday: string, addition?: PlannedRide): void {
  if (!setupAvailable()) {
    appError = "Finish or recover your ride before opening Weekly plan.";
    render();
    return;
  }
  enterPlan(monday, addition);
}
mountProgress({ ride: viewRecording, week: viewWeek });
byId("analysis-log").onclick = () => {
  const id = byId("analysis-panel").dataset.startedAt;
  if (id) viewRecording(id);
};
const refreshWeek = mountWeek((day, monday) => {
  if (!setupAvailable()) return;
  closePlan();
  if (ride?.status === "finished") ui.newRide.click();
  if (ui.options.disabled) return;
  planned = undefined;
  if (isSessionId(day.preset)) {
    sessions.select(day.preset);
  } else {
    // Loading a flexible workout keeps any explicit base power.
    spice.plan(day.preset, day.variant);
    selectPreset(ui.options, ui.duration, day.preset, String(day.minutes));
    byId("step-name").focus({ preventScroll: true });
  }
  planned = { day, monday, slot: slotKey(monday, day) };
  text(
    "loaded-day",
    "Weekly plan · " + day.day.toUpperCase() + " " + shortDate(planned.slot.slice(0, 10)),
  );
  render();
  window.scrollTo(0, 0);
}, viewRecording);
function newRide(trainer: Trainer, simulator: boolean): Ride {
  return new Ride(
    trainer,
    simulator,
    Date.now,
    (value) => training.sensors.applyToTelemetry(value, simulator),
    () => training.sensors.sourceSnapshot(simulator),
  );
}

function mode(): WorkoutMode {
  const selected = document.querySelector<HTMLInputElement>('input[name="workout"]:checked')?.value;
  return WORKOUT_OPTIONS.find((option) => option.id === selected)?.id ?? "endurance";
}
function automaticTarget(): number {
  return referenceFor(mode(), historyRecords);
}
function selectedWorkout(): Workout {
  return training.customWorkout ?? presetWorkout(mode(), Number(ui.duration.value));
}
function presetWorkout(id: WorkoutMode, minutes: number): Workout {
  const control = training.options.controlMode ?? "erg";
  const watts =
    control !== "erg" ||
    ui.watts.value.trim() === "" ||
    (ui.watts.disabled && !ui.watts.validity.valid)
      ? referenceFor(id, historyRecords)
      : ui.watts.valueAsNumber;
  return spice.apply(createWorkout(id, minutes, watts), id, control);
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
  ui.watts.value = "";
  const sources = ride?.record().sourceChanges?.at(-1)?.sources;
  if (sources)
    for (const metric of ["power", "cadence", "heartRate"] as const)
      training.sensors.selectSource(metric, sources[metric].source);
  if (workout.sessionId) {
    training.chooseWorkout(workout);
    return;
  }
  if (workout.referenceWatts !== undefined) ui.watts.value = String(workout.referenceWatts);
  const selected = WORKOUT_OPTIONS.find((option) =>
    workout.spice
      ? option.id === workout.spice.mode
      : option.name === workout.name || (option.id === "city" && workout.name === "City sprints"),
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

async function restoreCurrent(current: Ride, expected: RideCheckpoint): Promise<void> {
  await checkRideArchive();
  if (current !== ride || current.status !== "ready") return;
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

async function connect(
  simulator: boolean,
  recover?: RideCheckpoint,
  retry?: Trainer,
): Promise<void> {
  if (connecting || trainer?.connection.current === "ready") return;
  if (saving) return;
  connecting = true;
  appError = "";
  // The interrupted ride already saved its final position. Rewriting the
  // checkpoint here would invalidate the revision passed to restoreCurrent.
  if (!recover && ride?.status !== "interrupted") persistRide(true);
  savedAt = 0;
  savedStatus = "";
  ride?.dispose();
  try {
    // connect() stays in this click's activation so Chrome can open its Bluetooth chooser.
    const next = retry ?? createTrainerConnection(simulator);
    trainer = next;
    ride = newRide(next, simulator);
    const pending = next.connect();
    render();
    await pending;
    if (recover) await restoreCurrent(ride, recover);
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
  if (status === "interrupted") return "Check the trainer, then reconnect to recover your ride.";
  if (status === "finished") {
    if (saving) return "Saving your ride…";
    if (!ride?.elapsed) return "Ready for another try.";
    return savedToDevice ? "Your ride is saved below." : "Download your ride below to keep it.";
  }
  if (ride?.busy) return "Waiting for the trainer…";
  if (status === "paused")
    return ride?.testPauseInvalidatesResult
      ? "Test interrupted · resume for practice only."
      : "Paused · resume when ready";
  if (active) {
    if (!savedToDevice) return "Autosave failed · export when finished";
    return document.fullscreenElement ? "Autosave on" : "Esc to pause · autosave on";
  }
  return connected ? "Start pedaling, then start your ride." : "Try a demo or connect a trainer.";
}

function render(): void {
  const connected = trainer?.connection.current === "ready";
  const active = ride?.active ?? false;
  if (active && byId("ride-page").hidden) closePlan();
  const status = ride?.status ?? "ready";
  const ended = status === "finished" || status === "interrupted";
  persistRide();
  const workout = ride?.workout ?? previewWorkout();
  const elapsed = ride?.elapsed ?? 0;
  const workoutElapsed = ride?.workoutElapsed ?? elapsed;
  const stage = currentStep(workout, workoutElapsed);
  const controlMode = ride?.workout ? ride.controlMode : (training.options.controlMode ?? "erg");
  document.body.classList.toggle("riding", active);
  if (ended !== document.body.classList.contains("ended")) window.scrollTo(0, 0);
  document.body.classList.toggle("ended", ended);
  updateArcade(ride);
  byId("wide-track").hidden = !active;
  if (ended) setWide(false);

  document.body.classList.toggle("open-ride", workout.seconds === null);
  renderConnection(connected, active);
  updateLink(ride);
  renderHeading(status, active, ended, workout, stage);
  renderSetup(status, controlMode, workout);
  riderSettings.update(ride, connected);
  renderActions(status, active, ended, connected, controlMode, workout);
  if (ride?.active) renderLiveMetrics(ride, workout, stage, connected);
  else document.body.classList.remove("in-pocket");
  if (!active || workout.seconds !== null)
    renderProfile(workout, stage.index, workoutElapsed, active, controlMode);
  renderNotice(connected, controlMode);

  text("distance", `${(ride?.distanceKm ?? 0).toFixed(2)} km`);
  text("average", `${ride?.averagePower ?? "—"} W`);
  text("work", `${(ride?.workKj ?? 0).toFixed(1)} kJ`);
  renderSummary(ended);
  renderSavedRides(active);
  void keepScreenAwake(active);
  training.update(ride, trainer, historyRecords);
  updateImmersive(ride, stage.remaining);
}

function renderConnection(connected: boolean, active: boolean): void {
  byId("browser-help").hidden = supportsBluetooth || connected;
  ui.connect.hidden = connected;
  ui.demo.hidden = connected;
  ui.connect.disabled = connecting || Boolean(saving) || !supportsBluetooth;
  ui.demo.disabled = connecting || Boolean(saving);
  ui.guide.hidden = connected || hasUnresolvedRecovery() || training.options.controlMode !== "erg";
  ui.guide.disabled = connecting || Boolean(saving) || training.sensors.hasMixedSources(true);
  ui.disconnect.hidden = !connected;
  const pulse = training.sensors.state.current;
  const monitor = pulse.sensors["heart-rate"];
  const paired = monitor?.state.status === "connected" && monitor.simulator === ride?.simulator;
  const pair = byId("pair-pulse", HTMLButtonElement);
  pair.hidden = !connected || ride?.status !== "ready" || (!supportsBluetooth && !ride.simulator);
  pair.disabled =
    monitor?.state.status === "connecting" || (paired && pulse.sources.heartRate === "external");
  text(
    "pair-pulse",
    pair.disabled
      ? paired
        ? "♥ Monitor selected"
        : "Pairing…"
      : ride?.simulator
        ? "Use demo heart rate"
        : paired
          ? "Use heart monitor"
          : "Pair & use heart monitor",
  );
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
          ? "Unverified hardware · ERG available"
          : "Unverified hardware · ERG unavailable"
      : "Bluetooth FTMS · Chrome or Edge · Hardware validation pending",
  );
}
function renderHeading(
  status: RideStatus,
  active: boolean,
  ended: boolean,
  workout: Workout,
  stage: ReturnType<typeof currentStep>,
): void {
  text(
    "ride-state",
    {
      ready: "STANDBY",
      starting: "STARTING",
      riding: "● RIDING",
      paused: "PAUSED",
      stopping: "STOPPING",
      finished: saving ? "SAVING" : ride?.elapsed && savedToDevice ? "SAVED" : "ENDED",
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
}
function renderSetup(status: RideStatus, controlMode: RideControlMode, workout: Workout): void {
  ui.options.disabled = status !== "ready";
  byId("open-week").hidden = Boolean(ride?.active);
  byId("open-week", HTMLButtonElement).disabled = !setupAvailable();
  byId("return-week").hidden = status !== "finished";
  byId("return-week", HTMLButtonElement).disabled = !setupAvailable();
  byId("load-today", HTMLButtonElement).disabled = ui.options.disabled || !setupAvailable();
  if (planned && (status !== "ready" || !matchesPlan(planned.day, workout))) planned = undefined;
  byId("loaded-plan").hidden = !planned;
  byId("find-ride", HTMLButtonElement).disabled = ui.options.disabled;
  const custom = Boolean(training.customWorkout);
  byId("setup-finder").hidden = custom;
  byId("preset-settings").hidden = custom;
  ui.watts.disabled =
    status !== "ready" || controlMode !== "erg" || Boolean(training.customWorkout);
  byId("power-setting").hidden = controlMode !== "erg";
  byId("target-help").hidden = custom || controlMode !== "erg";
  ui.duration.disabled = status !== "ready" || mode() === "free";
  if (status === "ready" && !custom && ui.watts.checkValidity())
    updateFinder(workout, controlMode, ui.watts.value || `auto-${automaticTarget()}`);
  spice.update(workout, mode(), controlMode, status !== "ready", Boolean(training.customWorkout));
  const timedPreview = status === "ready" && controlMode === "erg" && ui.watts.checkValidity();
  riderSettings.preview(timedPreview ? workout : undefined, mode(), previewPowerRange());

  text(
    "target-help",
    ui.watts.value.trim() === ""
      ? `Auto · ${automaticTarget()} W base. ${workout.seconds === null ? "Set your own power." : "Set your own or preview an FTP suggestion below."}`
      : "Your base at 100% intensity. Clear for Auto. Targets stop at 600 W.",
  );
  byId("clear-custom").hidden = !training.customWorkout;
  byId("custom-workout").hidden = !training.customWorkout || Boolean(workout.sessionId);
  sessions.update(
    workout,
    status === "ready",
    controlMode === "erg",
    previewPowerRange(),
    riderSettings.ftp,
  );
}
function missingTestPower(workout: Workout): boolean {
  if (
    workout.sessionId !== "ftp-test" ||
    ride?.status !== "ready" ||
    trainer?.connection.current !== "ready"
  )
    return false;
  const data = training.sensors.state.current;
  switch (data.sources.power) {
    case "none":
      return true;
    case "external":
      return !data.sensors.power?.telemetry.fresh || data.sensors.power.telemetry.value === null;
    case "trainer":
      return (
        trainer.capabilities.current?.supportsPowerMeasurement === false &&
        ride.telemetry?.instantaneousPowerWatts === undefined
      );
  }
}

function renderActions(
  status: RideStatus,
  active: boolean,
  ended: boolean,
  connected: boolean,
  controlMode: RideControlMode,
  workout: Workout,
): void {
  ui.start.hidden = (active && status !== "paused") || ended;
  const invalidSession = !sessions.valid();
  const invalidWatts = !ui.watts.checkValidity();
  const needsPower = missingTestPower(workout);
  ui.start.disabled =
    !connected ||
    hasUnresolvedRecovery() ||
    !supportsMode(trainer?.capabilities.current, controlMode) ||
    training.sensors.hasMixedSources(ride?.simulator ?? false) ||
    Boolean(ride?.busy) ||
    invalidSession ||
    needsPower ||
    invalidWatts;
  const hiddenSelection =
    status === "ready" &&
    !training.customWorkout &&
    ui.options.querySelector("label[hidden] input:checked");
  text(
    "start",
    status === "paused"
      ? "Resume ride →"
      : hiddenSelection || workout.sessionId
        ? `Start ${workout.name.replace(/ mix \d+$/, "")} →`
        : "Start ride →",
  );
  const recovering = hasUnresolvedRecovery();
  byId("recovery-link").hidden = !recovering;
  byId("action-hint").hidden = recovering;
  ui.pause.hidden = status !== "riding";
  ui.stop.hidden = !active;
  ui.stop.disabled = status === "stopping";
  ui.stop.textContent = status === "stopping" ? "Stopping…" : "■ End ride";

  text(
    "action-hint",
    needsPower
      ? "FTP test needs power. Check Power source in Sensors."
      : invalidSession
        ? "Enter a session reference from 25 to 600 W."
        : invalidWatts
          ? "Choose 25–600 W in 5 W steps, or clear for Auto."
          : actionHint(status, active, connected),
  );
}
function renderLiveMetrics(
  session: Ride,
  workout: Workout,
  stage: ReturnType<typeof currentStep>,
  connected: boolean,
): void {
  const { intensity, controlMode, status, elapsed, workoutElapsed, plannedTarget } = session;
  const telemetry = connected ? session.telemetry : null;
  const watts = renderLiveChart(session.samples, elapsed, controlMode, status);
  const showingPower =
    telemetry?.instantaneousPowerWatts !== undefined && watts !== null && !session.powerSignalBreak;
  renderInstruments({
    telemetry:
      showingPower && status === "riding"
        ? { ...telemetry, instantaneousPowerWatts: watts }
        : telemetry,
    status,
    controlMode,
    target: plannedTarget,
    intensity,
    elapsed,
    controlTarget: session.controlTarget,
    referenceWatts: workout.referenceWatts,
    autoPause: session.autoPauseSeconds,
    resistanceIncrement: trainer?.capabilities.current?.resistanceRange?.increment,
    busy: session.busy,
    settling: status === "riding" && controlMode === "erg" && session.ergState !== undefined,
    remaining: stage.remaining,
    duration: projectedDuration(workout.seconds, elapsed, workoutElapsed),
    distanceKm: session.distanceKm,
    connected,
    simulator: session.simulator,
    source: training.sensors.state.current.sources.power,
  });
  renderUpNext(
    workout,
    workoutElapsed,
    status,
    controlMode,
    intensity,
    session.adjustment,
    previewPowerRange(),
  );
}
function renderNotice(connected: boolean, controlMode: RideControlMode): void {
  const error =
    [
      appError,
      ride?.error,
      connected &&
      controlMode === "erg" &&
      !usablePowerRange(trainer?.capabilities.current?.powerRange)
        ? "ERG needs a supported target between 0 and 50 W for resume and easing. Choose another ride control."
        : "",
      connected && !supportsMode(trainer?.capabilities.current, controlMode)
        ? training.customWorkout?.sessionId === "ftp-test"
          ? "This trainer needs resistance control for the FTP test. Choose another session."
          : "Trainer connected. Choose a supported mode under Ride control."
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
}
function renderProfile(
  workout: ReturnType<typeof createWorkout>,
  index: number,
  elapsed: number,
  active: boolean,
  controlMode: RideControlMode,
): void {
  const erg = controlMode === "erg";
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

  const adjustment = erg ? (ride?.adjustment ?? 0) : 0;
  const intensity = erg ? (ride?.intensity ?? 100) : 100;
  const key = JSON.stringify([workout, adjustment, intensity, erg, previewPowerRange()]);
  if (key !== profileKey) {
    profileKey = key;
    profileStage = "";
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
    const opening = workout.steps[0];
    text("opening-label", erg ? "STARTING POWER" : "FIRST EFFORT");
    text("opening-value", erg ? `${powers[0]?.start} W` : (opening?.name ?? "Ride"));
    const timedPower = erg && workout.seconds !== null;
    text("peak-label", timedPower ? "PEAK POWER" : "DURATION");
    text(
      "peak-value",
      timedPower
        ? `${peakPower} W`
        : workout.seconds === null
          ? "Open"
          : formatTime(workout.seconds),
    );
    text(
      "preview-stats",
      erg ? `${powers[0]?.start} W start · ${peakPower} W peak` : "Effort cues · no power target",
    );
    workout.steps.forEach((step, i) => {
      const power = powers[i];
      if (!power) throw new Error("Missing workout power.");
      const bar = profileBar(step, power.start, power.end, max, erg);
      bar.title = `${step.name}${erg ? `: ${labels[i]}` : ""}${Number.isFinite(step.seconds) ? ` · ${formatTime(step.seconds)}` : ""}`;
      const caption = document.createElement("span");
      caption.textContent = erg ? (labels[i] ?? "") : step.name;
      if (!erg || Math.min(power.start, power.end) / max >= 0.28) bar.append(caption);
      ui.profile.append(bar);
    });
    const marker = document.createElement("span");
    marker.className = "profile-marker";
    ui.profile.append(marker);
    byId("focus-profile").replaceChildren(
      ...Array.from(ui.profile.children, (node) => node.cloneNode(true)),
    );
    ui.profile.setAttribute(
      "aria-label",
      workout.steps
        .map((step, i) => `${step.name}${erg ? `, ${labels[i]}` : `, ${formatTime(step.seconds)}`}`)
        .join("; "),
    );
  }
  const stage = `${index}-${active ? "live" : "preview"}`;
  for (const profile of [ui.profile, byId("focus-profile")]) {
    if (stage !== profileStage)
      profile.querySelectorAll(".profile-block").forEach((bar, i) => {
        bar.classList.toggle("current", active && i === index);
        bar.classList.toggle("done", i < index);
      });
    const marker = profile.querySelector<HTMLElement>(".profile-marker");
    if (!marker) throw new Error("Missing workout progress marker.");
    marker.hidden = !ride?.workout || workout.seconds === null;
    marker.style.left = `${Math.min(100, (elapsed / (workout.seconds ?? 1)) * 100)}%`;
  }
  profileStage = stage;
}

function createCheckpoint(
  record: RideRecord,
  workout: Workout,
  adjustment: number,
  previousSavedAt: string | undefined,
): RideCheckpoint {
  return {
    version: 1,
    workout,
    record,
    adjustment,
    savedAt: new Date(
      Math.max(Date.now(), previousSavedAt ? Date.parse(previousSavedAt) + 1 : 0),
    ).toISOString(),
  };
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
  const record = ride.record();
  previousRecord = record;
  savedAt = ride.elapsed;
  savedStatus = ride.status;
  const workout = ride.workout;
  const adjustment = ride.adjustment;
  const reachedEnd = workout.seconds !== null && ride.workoutElapsed >= workout.seconds;
  const finished = ride.status === "finished" || reachedEnd || ride.startedAt === archivedRideId;
  // A pause, edit or stop may follow another save before its transaction
  // completes. Use the previous committed timestamp for each queued edit.
  const save = async (): Promise<void> => {
    const expected = recovery?.savedAt;
    savedToDevice = finished
      ? await saveRide(record, expected)
      : await saveCheckpoint(createCheckpoint(record, workout, adjustment, expected), expected);
    if (!savedToDevice) return;
    recovery = loadCheckpoint();
    historyRecords = listRides();
  };
  const pending = saving ? saving.then(save) : save();
  saving = pending;
  void pending.then(() => {
    if (saving !== pending) return;
    saving = undefined;
    if (!ride?.active || !savedToDevice) render();
  });
}
function downloadRide(record: RideRecord): void {
  void act(async () => {
    downloadText(
      rideCsv(await fullRide(record)),
      `open-trainer-${record.simulator ? "demo-" : ""}${record.startedAt.replaceAll(":", "-")}.csv`,
      "text/csv;charset=utf-8",
    );
  });
}
// Browser scroll restoration can reopen a ride hundreds of pixels below the recovery card.
function revealRecovery(card: HTMLElement): void {
  const reveal = (): void => {
    requestAnimationFrame(() => {
      if (!card.hidden) card.scrollIntoView({ block: "nearest" });
    });
  };
  if (document.readyState === "complete") reveal();
  else window.addEventListener("pageshow", reveal, { once: true });
}

function renderSavedRides(active: boolean): void {
  const card = byId("recovery");
  if (card.hidden && recovery && !active && hasUnresolvedRecovery()) revealRecovery(card);
  card.hidden = !recovery || active;
  if (active) return;
  if (recovery) {
    const linked = trainer?.connection.current === "ready";
    const same = canRetry(recovery);
    const { record, workout } = recovery;
    const elapsed = formatTime(Math.floor(record.seconds));
    const detail = same
      ? "saved. Check resistance release. Reconnect to the same trainer or use Connect trainer to choose another. You’ll resume manually."
      : "recorded. Reconnect, then resume when ready.";
    text(
      "recovery-detail",
      `${record.simulator ? "Demo · " : ""}${workout.name} · ${elapsed} ${detail}`,
    );
    text(
      "restore-ride",
      linked ? "Restore paused ride →" : same ? "Reconnect & recover →" : "Connect to recover →",
    );
    byId("restore-ride", HTMLButtonElement).disabled =
      connecting || Boolean(saving) || (linked && ride?.status === "interrupted");
    byId("archive-recovery", HTMLButtonElement).disabled = connecting || Boolean(saving);
  }
  const key =
    (recovery?.record.startedAt ?? "") +
    JSON.stringify(
      historyRecords.map((record) => [
        record.startedAt,
        record.seconds,
        record.completed,
        record.effortRating,
        record.plannedSlot,
      ]),
    );
  if (key !== historyKey) {
    historyKey = key;
    updateToday();
    checkAnalysis(historyRecords);
    text("history-count", String(historyRecords.length));
    renderRideHistory(byId("ride-history"), historyRecords, downloadRide, training, rideAgain, {
      openWeek: viewWeek,
      rate: saveEffort,
      changed: refreshRecords,
      pending: recovery?.record.startedAt,
    });
    training.refreshStorage();
  }
}
function rideAgain(record: RideRecord): void {
  planned = undefined;
  if (!record.plan || ride?.active || saving || hasUnresolvedRecovery() || connecting) {
    appError = "Finish or save the current ride before choosing a past workout.";
    render();
    return;
  }
  if (ride?.status === "finished") ui.newRide.click();
  if (ride && ride.status !== "ready") {
    appError = "Reconnect your trainer before choosing another workout.";
    render();
    return;
  }
  training.clearCustom();
  byId("ride-mode", HTMLSelectElement).value = record.controlMode ?? "erg";
  if (record.routeId) byId("route-select", HTMLSelectElement).value = findRoute(record.routeId).id;
  const plan = record.plan;
  const steps =
    plan.seconds === null ? plan.steps.map((step) => ({ ...step, seconds: Infinity })) : plan.steps;
  training.chooseWorkout({ ...plan, steps });
}

function renderSummary(ended: boolean): void {
  ui.summary.hidden = Boolean(ride?.active) || (!previousRecord && !ended);
  if (ui.summary.hidden) return;
  const grid = document.querySelector(".ride-grid");
  const aboveGrid = ui.summary.nextElementSibling === grid;
  if (ended !== aboveGrid) {
    const anchor = ended ? grid : document.querySelector(".history-panel");
    anchor?.before(ui.summary);
  }
  ui.newRide.hidden = ride?.status !== "finished";
  ui.newRide.disabled = Boolean(saving);
  const record =
    ended && ride?.startedAt !== previousRecord?.startedAt ? undefined : previousRecord;
  byId("download").hidden = !record;
  byId("review-result").hidden = !record;
  updateRecap(ended ? (record ?? undefined) : undefined);
  const finished = ride?.status === "finished" && record ? record : undefined;
  updateFinish(finished);
  updateRating(finished, savedToDevice && !saving);
  if (!record) {
    text("summary-label", "NO RIDE DATA RECORDED");
    text("summary-title", "Ready for another try.");
    text("summary-detail", "This attempt ended before ride data was recorded.");
    return;
  }
  text(
    "summary-label",
    saving
      ? "SAVING…"
      : savedToDevice
        ? "SAVED ON THIS DEVICE"
        : "DOWNLOAD TO KEEP THIS RIDE · SAVE FAILED",
  );
  const { title, detail } = summaryCopy(record, ended, savedToDevice);
  text("summary-title", title);
  text("summary-detail", detail);
}

byId("history-link").addEventListener("click", () => {
  byId("history", HTMLDetailsElement).open = true;
  byId("history-title").focus();
});
byId("review-result").addEventListener("click", () => {
  if (previousRecord) training.analyze(previousRecord);
});
ui.connect.addEventListener("click", () => void connect(false));
ui.demo.addEventListener("click", () => void connect(true));
ui.guide.onclick = () =>
  void act(async () => {
    if (connecting || hasUnresolvedRecovery() || trainer?.connection.current === "ready") return;
    await checkRideArchive();
    await connect(true);
    if (
      !ride?.simulator ||
      !rideIsReady(ride) ||
      ride.trainer.connection.current !== "ready" ||
      hasUnresolvedRecovery() ||
      training.sensors.hasMixedSources(true)
    )
      return;
    await ride.start({
      name: "Guided demo",
      seconds: 30,
      steps: [
        { name: "Green means on target", seconds: 10, watts: 80, effort: "easy" },
        { name: "Try − to ease off", seconds: 10, watts: 100, effort: "steady" },
        { name: "P to pause and resume", seconds: 10, watts: 70, effort: "easy" },
      ],
    });
  });
ui.disconnect.addEventListener(
  "click",
  () =>
    void act(async () => {
      await trainer?.disconnect();
    }),
);
// Pairing can finish after the session changes or a workout starts.
function rideIsReady(session: Ride): boolean {
  return session === ride && session.status === "ready";
}
byId("pair-pulse").onclick = () =>
  void act(async () => {
    const session = ride;
    if (!session || !rideIsReady(session)) return;
    const sensors = training.sensors;
    const current = sensors.state.current.sensors["heart-rate"];
    if (current?.state.status !== "connected" || current.simulator !== session.simulator)
      await sensors.connect("heart-rate", session.simulator);
    const monitor = sensors.state.current.sensors["heart-rate"];
    if (
      rideIsReady(session) &&
      monitor?.state.status === "connected" &&
      monitor.simulator === session.simulator
    )
      sensors.selectSource("heartRate", "external");
  });

async function resumeRide(session: Ride): Promise<void> {
  await saving;
  const checkpoint = recovery;
  if (checkpoint) {
    await checkRideArchive();
    const fresh = loadCheckpoint();
    if (
      fresh?.savedAt !== checkpoint.savedAt ||
      fresh.record.startedAt !== checkpoint.record.startedAt
    )
      throw new Error(
        "This ride changed in another tab. End this session and reload to see the latest version.",
      );
  }
  if (ride === session && session.status === "paused") await session.resume();
}
function canStart(session: Ride): boolean {
  return (
    rideIsReady(session) &&
    setupAvailable() &&
    !byId("ride-page").hidden &&
    sessions.valid() &&
    ui.watts.checkValidity() &&
    !training.sensors.hasMixedSources(session.simulator)
  );
}
async function startRide(session: Ride): Promise<void> {
  const workout = selectedWorkout();
  const options = training.options;
  const selected = planned;
  const request = JSON.stringify([workout, options]);
  await checkRideArchive();
  if (!canStart(session) || missingTestPower(workout)) return;
  if (selected !== planned || request !== JSON.stringify([selectedWorkout(), training.options])) {
    throw new Error("Ride setup changed. Check your targets and press Start again.");
  }
  if (planned && !session.simulator && matchesPlan(planned.day, workout)) {
    const { slot } = planned;
    const pinned = pinnedRide(listRides(), slot);
    if (!pinned) options.plannedSlot = slot;
  }
  await session.start(workout, { ...options, ftpAtStart: riderSettings.ftp ?? null });
}
ui.start.addEventListener("click", () => {
  const currentRide = ride;
  if (
    !currentRide ||
    hasUnresolvedRecovery() ||
    !sessions.valid() ||
    !ui.watts.reportValidity() ||
    training.sensors.hasMixedSources(currentRide.simulator)
  )
    return;
  const beginning = currentRide.status === "ready";
  void act(() => (beginning ? startRide(currentRide) : resumeRide(currentRide)));
  if (beginning && !document.body.classList.contains("immersive")) window.scrollTo(0, 0);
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
function setWide(wide: boolean): void {
  document.body.classList.toggle("wide-track", wide);
  const button = byId("wide-track");
  if (button.getAttribute("aria-pressed") !== String(wide))
    button.setAttribute("aria-pressed", String(wide));
}
byId("wide-track").onclick = () => setWide(!document.body.classList.contains("wide-track"));

function adjustRide(direction: 1 | -1): void {
  if (direction > 0 && ride?.controlMode === "erg" && !riderSettings.confirmIncrease(ride)) return;
  void act(async () => {
    if (ride?.controlMode === "erg") await ride.adjustIntensity(direction * INTENSITY_STEP);
    else await ride?.adjust(direction);
    persistRide(true);
  });
}
ui.down.addEventListener("click", () => adjustRide(-1));
ui.up.addEventListener("click", () => adjustRide(1));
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
    void act(async () => {
      persistRide(true);
      await saving;
      if (!savedToDevice && previousRecord) {
        downloadRide(previousRecord);
        appError =
          "Browser storage could not save the latest ride, so its current CSV download was started instead. The full JSON backup is unavailable until saving works again.";
        return;
      }
      downloadText(
        await exportAllData(),
        `open-trainer-backup-${new Date().toISOString().slice(0, 10)}.json`,
        "application/json",
      );
    }),
);
function canRetry(checkpoint: RideCheckpoint): boolean {
  return (
    !checkpoint.record.simulator &&
    ride?.status === "interrupted" &&
    ride.startedAt === checkpoint.record.startedAt &&
    trainer?.connection.current === "disconnected"
  );
}
byId("restore-ride").addEventListener("click", () => {
  const checkpoint = recovery;
  if (!checkpoint || connecting || saving) return;
  if (trainer?.connection.current !== "ready") {
    void connect(
      checkpoint.record.simulator,
      checkpoint,
      canRetry(checkpoint) ? trainer : undefined,
    );
    return;
  }
  const currentRide = ride;
  if (currentRide?.status !== "ready" || currentRide.simulator !== checkpoint.record.simulator) {
    appError = "Disconnect this trainer first, then choose Connect to recover.";
    render();
    return;
  }
  void act(() => restoreCurrent(currentRide, checkpoint));
});
byId("archive-recovery").addEventListener(
  "click",
  () =>
    void act(async () => {
      const checkpoint = recovery;
      if (!checkpoint || ride?.active || connecting || saving) return;
      if (await saveRide({ ...checkpoint.record, plan: checkpoint.workout }, checkpoint.savedAt)) {
        archivedRideId = checkpoint.record.startedAt;
        recovery = loadCheckpoint();
        historyRecords = listRides();
      } else appError = "Could not update browser storage. Export a backup to keep your data.";
    }),
);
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
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") persistRide(true);
  void keepScreenAwake(ride?.active ?? false);
});
window.addEventListener("pagehide", () => {
  if (!ride?.workout || !ride.elapsed || hasUnresolvedRecovery() || (!ride.active && !saving))
    return;
  saveRideExit(
    createCheckpoint(ride.record(), ride.workout, ride.adjustment, recovery?.savedAt),
    ride.status === "finished",
  );
});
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
const { enter: enterPlan, close: closePlan } = mountPlanPage(
  setupAvailable,
  refreshWeek,
  () => {
    checkPlannedRide();
    historyKey = "";
    refreshRecords();
  },
  () => {
    const record = previousRecord;
    if (record && !record.simulator) viewWeek(plannedWeek(record) ?? recordedWeek(record));
    else enterPlan();
  },
);
