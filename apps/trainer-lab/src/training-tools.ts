import type { Ride, RideRecord } from "./ride";
import type { RideControlMode, RideOptions } from "./ride-control";
import { supportsMode } from "./ride-control";
import { ROUTES, findRoute, compatibleGhosts, ghostDistance } from "./routes";
import { projectedDuration } from "./ride-plan";
import { currentStep, formatTime, type Workout } from "./workout";
import { mountWorkoutEditor } from "./workout-editor";
import { mountSensors } from "./ui/sensors";
import { showAnalysis } from "./ui/ride-analysis";
import { byId, text } from "./ui/dom";
import {
  SensorManager,
  RideCoach,
  screenAwakeStatus,
  importRideBackup,
  fullRide,
  hasRideDistance,
  rideStorageInfo,
  BACKUP_BYTE_LIMIT,
  deleteRide,
  downloadBytes,
  rideFit,
  type Trainer,
} from "./services";

interface TrainingTools {
  readonly sensors: SensorManager;
  lap(): void;
  readonly customWorkout: Workout | undefined;
  readonly options: RideOptions;
  chooseWorkout: (workout: Workout, scroll?: boolean) => void;
  clearCustom(): void;
  analyze: (record: RideRecord) => void;
  exportFit: (record: RideRecord) => void;
  remove: (record: RideRecord) => void;
  update(ride: Ride | undefined, trainer: Trainer | undefined, history: RideRecord[]): void;
  refreshStorage(): void;
}

export function mountTrainingTools(callbacks: {
  run: (operation: () => void | Promise<void>) => Promise<void>;
  runRide: (operation: () => void | Promise<void>) => Promise<void>;
  selectedWorkout: () => Workout;
  refresh: () => void;
  reload: () => void;
}): TrainingTools {
  const sensors = new SensorManager();
  mountSensors(byId("sensor-panel"), sensors);
  const coach = new RideCoach();
  let currentRide: Ride | undefined;
  let records: RideRecord[] = [];
  let custom: Workout | undefined;
  let ghostKey = "";
  let selectedGhost: RideRecord | undefined;
  const mode = byId("ride-mode", HTMLSelectElement);
  const route = byId("route-select", HTMLSelectElement);
  const ghost = byId("ghost-select", HTMLSelectElement);
  let previousMode: string | undefined;
  function clearCustom(): void {
    if (previousMode && mode.value === "resistance") mode.value = previousMode;
    previousMode = undefined;
    custom = undefined;
    byId("custom-workout").textContent = "Choose a favorite or build your own.";
  }
  function chooseWorkout(workout: Workout, scroll = true): void {
    if (workout.sessionId === "ftp-test") {
      previousMode ??= mode.value;
      mode.value = "resistance";
    } else clearCustom();
    custom = workout;
    byId("custom-workout").textContent = `Selected: ${workout.name}`;
    callbacks.refresh();
    if (scroll) window.scrollTo({ top: 0 });
  }
  const editor = mountWorkoutEditor(byId("workout-editor"), chooseWorkout);
  for (const item of ROUTES) route.add(new Option(`${item.name} · ${item.lengthKm} km`, item.id));
  for (const input of [mode, route, ghost]) input.addEventListener("change", callbacks.refresh);
  byId("clear-custom").addEventListener("click", () => {
    clearCustom();
    callbacks.refresh();
  });
  byId("edit-current").addEventListener("click", () => {
    void callbacks.run(() => {
      editor.load(currentRide?.workout ?? callbacks.selectedWorkout());
      const panel = byId("editor-details", HTMLDetailsElement);
      panel.open = true;
      panel.scrollIntoView({ block: "start" });
    });
  });
  const skip = byId("skip-interval", HTMLButtonElement);
  let warmupConfirmation: { ride: Ride; index: number; until: number } | undefined;
  skip.addEventListener("click", () => {
    if (!currentRide?.workout) return;
    const stage = currentStep(currentRide.workout, currentRide.workoutElapsed);
    const warmup = /^warm[ -]?up$/i.test(stage.step.name);
    if (
      warmup &&
      (warmupConfirmation?.ride !== currentRide ||
        warmupConfirmation.index !== stage.index ||
        performance.now() >= warmupConfirmation.until)
    ) {
      warmupConfirmation = {
        ride: currentRide,
        index: stage.index,
        until: performance.now() + 5000,
      };
      skip.textContent = "Confirm skip warm-up step →";
      return;
    }
    const expiredStep = warmupConfirmation && !warmup;
    warmupConfirmation = undefined;
    skip.textContent = "Skip interval →";
    if (!expiredStep) void callbacks.runRide(async () => currentRide?.skipInterval());
  });
  byId("extend-interval").addEventListener(
    "click",
    () =>
      void callbacks.runRide(() => {
        currentRide?.extendInterval();
      }),
  );
  let clearExtension: ReturnType<typeof setTimeout> | undefined;
  const extension = byId("extension-status");
  byId("extend-ride").addEventListener(
    "click",
    () =>
      void callbacks.runRide(() => {
        const ride = currentRide;
        const plan = ride?.workout;
        if (!ride || !plan) return;
        ride.extendRide();
        if (ride.workout === plan || !ride.workout?.seconds) return;
        const duration = projectedDuration(ride.workout.seconds, ride.elapsed, ride.workoutElapsed);
        if (duration === null) return;
        extension.textContent = "Ride extended to " + formatTime(Math.round(duration));
        clearTimeout(clearExtension);
        clearExtension = setTimeout(() => {
          extension.textContent = "";
          callbacks.refresh();
        }, 3000);
      }),
  );
  const sound = byId("audio-cues", HTMLInputElement);
  const speech = byId("spoken-cues", HTMLInputElement);
  // Keep focus on the checkbox while the browser grants audio access.
  // Disabling a focused input would blur it and close the Arcade menu.
  const cues = byId("cue-options");
  for (const checkbox of [sound, speech]) {
    checkbox.addEventListener("click", (event) => {
      if (cues.ariaBusy === "true") event.preventDefault();
    });
    checkbox.addEventListener(
      "change",
      () =>
        void callbacks.run(async () => {
          cues.ariaBusy = "true";
          try {
            await coach.enable(sound.checked, speech.checked);
          } catch (error) {
            sound.checked = speech.checked = false;
            throw error;
          } finally {
            cues.ariaBusy = "false";
          }
        }),
    );
  }
  byId("import-backup", HTMLInputElement).addEventListener("change", (event) => {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    void callbacks.run(async () => {
      if (currentRide?.active) throw new Error("End your ride before importing a backup.");
      if (file.size > BACKUP_BYTE_LIMIT) throw new Error("Choose a ride backup of 128 MB or less.");
      const json = await file.text();
      if (currentRide?.active) throw new Error("End your ride before importing a backup.");
      const result = await importRideBackup(json);
      byId("data-status").textContent =
        `Merged ${result.imported} rides. ${result.total} saved.${result.recovered ? " An unfinished ride is available to recover." : ""}`;
      callbacks.reload();
    });
  });
  ghost.addEventListener(
    "change",
    () =>
      void callbacks.run(async () => {
        selectedGhost = undefined;
        const selected = records.find((record) => record.startedAt === ghost.value);
        if (selected) {
          const full = await fullRide(selected);
          if (ghost.value === full.startedAt) selectedGhost = full;
        }
      }),
  );
  function updateTerrain(ride: Ride | undefined, history: RideRecord[]): void {
    const selectedRoute = findRoute(route.value);
    renderTerrain(selectedRoute, ride?.distanceKm ?? 0);
    const comparable = compatibleGhosts(
      history,
      selectedRoute.id,
      ride?.simulator ?? false,
      hasRideDistance,
    ).filter((record) => record.startedAt !== ride?.startedAt);
    const key = JSON.stringify(comparable.map((record) => [record.startedAt, record.seconds]));
    if (key !== ghostKey) {
      ghostKey = key;
      const chosen = ghost.value;
      ghost.replaceChildren(new Option("Ride solo", ""));
      for (const record of comparable)
        ghost.add(
          new Option(
            `${new Date(record.startedAt).toLocaleDateString()} · ${formatTime(Math.floor(record.seconds))}`,
            record.startedAt,
          ),
        );
      if (comparable.some((record) => record.startedAt === chosen)) ghost.value = chosen;
    }
    const ghostRide = selectedGhost?.startedAt === ghost.value ? selectedGhost : undefined;
    const ghostKm = ghostRide ? ghostDistance(ghostRide, ride?.elapsed ?? 0) : null;
    const lead = (ride?.distanceKm ?? 0) - (ghostKm ?? 0);
    byId("ghost-status").textContent = ghostRide
      ? ghostKm === null
        ? "Ghost has finished its recorded ride."
        : `${Math.abs(lead * 1000).toFixed(0)} m ${lead >= 0 ? "ahead of" : "behind"} your ghost`
      : comparable.length
        ? "Choose a past ride to race your own line."
        : "Complete a terrain ride to unlock a matching ghost.";
  }
  return {
    sensors,
    lap: () => coach.lap(),
    chooseWorkout,
    get customWorkout(): Workout | undefined {
      return custom;
    },
    clearCustom,
    get options(): RideOptions {
      return { controlMode: mode.value as RideControlMode, routeId: route.value };
    },
    analyze(record: RideRecord): void {
      void callbacks.run(async () => showAnalysis(await fullRide(record), records));
    },
    exportFit(record: RideRecord): void {
      void callbacks.run(async () =>
        downloadBytes(
          await rideFit(await fullRide(record)),
          `open-trainer-${record.simulator ? "demo-" : ""}${record.startedAt.replaceAll(":", "-")}.fit`,
          "application/octet-stream",
        ),
      );
    },
    remove(record: RideRecord): void {
      void callbacks.run(async () => {
        if (currentRide?.active) throw new Error("End your ride before managing history.");
        await deleteRide(record.startedAt);
        callbacks.reload();
      });
    },
    update(ride: Ride | undefined, trainer: Trainer | undefined, history: RideRecord[]): void {
      if (currentRide !== ride || !ride?.active) {
        clearTimeout(clearExtension);
        extension.textContent = "";
      }
      currentRide = ride;
      records = history;
      const busy = ride !== undefined && ride.status !== "ready";
      const test = (ride?.workout ?? custom)?.sessionId === "ftp-test";
      mode.disabled = busy || test;
      route.disabled = busy;
      editor.setBusy(busy);
      byId("clear-custom", HTMLButtonElement).disabled = busy;
      byId("edit-current", HTMLButtonElement).disabled = busy || test;
      if (ride?.workout) {
        mode.value = ride.controlMode;
        if (ride.routeId) route.value = ride.routeId;
      }
      for (const option of mode.options)
        option.disabled =
          Boolean(trainer?.capabilities.current) &&
          !supportsMode(trainer?.capabilities.current, option.value as RideControlMode);
      byId("mode-help").textContent =
        mode.value === "erg"
          ? "Your trainer adjusts resistance to hold target power."
          : mode.value === "resistance"
            ? "Set resistance, then shift gears to change effort."
            : "Shift with the gradient. Trainer speed sets distance.";
      const terrain = mode.value === "terrain";
      byId("terrain-setup").hidden = !terrain;
      byId("terrain-progress").hidden = !terrain;
      if (terrain) updateTerrain(ride, history);
      updateCues(ride);
      if (
        warmupConfirmation &&
        (warmupConfirmation.ride !== ride ||
          !ride.workout ||
          warmupConfirmation.index !== currentStep(ride.workout, ride.workoutElapsed).index ||
          performance.now() >= warmupConfirmation.until ||
          !ride.active)
      ) {
        warmupConfirmation = undefined;
        skip.textContent = "Skip interval →";
      }
      coach.update(ride);
      const wake = screenAwakeStatus();
      const wakeText = {
        active: "Screen stays awake",
        inactive: "Screen wake lock starts with your ride",
        requesting: "Keeping your screen awake…",
        unavailable: "Wake lock unavailable · check computer sleep settings",
      }[wake];
      byId("wake-status").textContent = wakeText;
      byId("wake-status").dataset.active = String(wake === "active");
      byId("import-backup", HTMLInputElement).disabled = Boolean(ride?.active);
    },
    refreshStorage(): void {
      try {
        const info = rideStorageInfo();
        byId("storage-detail").textContent =
          `${info.rides} / ${info.limit} rides · ${(info.bytes / 1_000_000).toFixed(2)} MB · ${info.samples.toLocaleString()} samples. Back up regularly; browser storage has a limited quota.`;
      } catch {
        byId("storage-detail").textContent =
          "Browser storage is unavailable. Download your ride to keep it.";
      }
    },
  };
}

function updateCues(ride: Ride | undefined): void {
  const fixedTest = ride?.workout?.sessionId === "ftp-test";
  const available =
    !fixedTest &&
    ["riding", "paused"].includes(ride?.status ?? "") &&
    !ride?.busy &&
    ride?.workout?.seconds !== null;
  for (const id of ["skip-interval", "extend-interval", "extend-ride"]) {
    const button = byId(id, HTMLButtonElement);
    button.disabled = !available;
    button.hidden = fixedTest || ride?.workout?.seconds === null;
  }
  const stage = ride?.workout ? currentStep(ride.workout, ride.workoutElapsed) : undefined;
  byId("cadence-cue").textContent = stage?.step.cadenceRpm
    ? `aim ${stage.step.cadenceRpm} rpm`
    : "rpm";
  const bpm = ride?.active ? ride.telemetry?.heartRateBpm : undefined;
  const showPulse = bpm !== undefined && bpm > 0;
  byId("heart-rate").hidden = !showPulse;
  byId("focus-pulse").hidden = !showPulse;
  text("heart-rate", showPulse ? `♥ ${bpm} bpm` : "");
  text("focus-heart", showPulse ? String(bpm) : "");
}
function renderTerrain(route: ReturnType<typeof findRoute>, distance: number): void {
  byId("route-title").textContent = route.name;
  byId("route-distance").textContent =
    `${(distance % route.lengthKm).toFixed(2)} / ${route.lengthKm} km · lap ${Math.floor(distance / route.lengthKm) + 1}`;
  const chart = byId("route-profile");
  if (chart.dataset.route !== route.id) {
    chart.dataset.route = route.id;
    chart.replaceChildren();
    for (const grade of route.grades) {
      const bar = document.createElement("span");
      bar.style.height = `${25 + (grade + 5) * 5}%`;
      bar.title = `${grade}% grade`;
      chart.append(bar);
    }
    const marker = document.createElement("i");
    marker.className = "route-marker";
    chart.append(marker);
  }
  const marker = chart.querySelector<HTMLElement>(".route-marker");
  if (marker) marker.style.left = `${(100 * (distance % route.lengthKm)) / route.lengthKm}%`;
}
