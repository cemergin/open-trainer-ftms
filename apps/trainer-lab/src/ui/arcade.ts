import { startAngle } from "./rider-geometry";
import { FrameClock } from "./animation";
import { streetEffort } from "./street-satire";
import { loadKit, loadCrowds, saveCrowds } from "../services";
import { mountKitEditor } from "./kit-editor";
import { Circuit, boostSeconds, circuitMeters, position, type Race } from "../arcade";
import type { Ride } from "../ride";
import { currentStep, formatTime } from "../workout";
import { createScene, type Frame } from "./circuit-art";
import { addCourses, cityForLap, createMap, namedCourse } from "./circuit-map";
import { byId } from "./dom";

function bonus(previous: Race, current: Race): string {
  if (current.lap > previous.lap) return `LAP ${current.lap}`;
  if (current.pickups > previous.pickups) return "DIAMOND +50";
  if (Math.floor(current.streak / boostSeconds) > Math.floor(previous.streak / boostSeconds))
    return "SLIPSTREAM +100";
  return "";
}

function standings(ride: Ride | undefined, race: Race, elapsed: number): void {
  const paused = ride?.status === "paused";
  byId("race-position").textContent = `P${position(elapsed, race.meters)} / 6`;
  byId("race-lap").textContent =
    `LAP ${race.lap} · ${race.estimated ? "~" : ""}${Math.floor(race.meters % circuitMeters)} M`;
  const speed = byId("race-speed");
  speed.hidden = !ride?.active;
  speed.textContent = paused ? "ON HOLD" : `GAME ${race.gameSpeedKph?.toFixed(1) ?? "—"} km/h`;
  byId("race-score").textContent = `${String(race.points).padStart(5, "0")} PTS`;
  byId("lap-progress").style.width = `${(race.meters % circuitMeters) / 10}%`;
  byId("circuit-tip").textContent = ride?.active
    ? `◆ ${race.pickups} · Pedal to collect`
    : "Pedal for diamonds · +50 each";
}

function bonuses(ride: Ride | undefined, race: Race): void {
  const active = ride?.status === "riding";
  const bonusLabel = byId("boost");
  bonusLabel.hidden =
    !active || (race.boostPercent === 0 && (ride.controlMode !== "erg" || race.streak === 0));
  bonusLabel.textContent =
    race.boostPercent > 0
      ? `⚡ +${race.boostPercent}% SPEED`
      : ride?.controlMode === "erg"
        ? `BOOST  ${Math.min(race.streak, boostSeconds)}/${boostSeconds}s`
        : "POWER BOOST";
  bonusLabel.classList.toggle("charged", race.boostPercent > 0);
  const streak = byId("streak");
  streak.hidden = ride?.controlMode !== "erg" || !ride.active || race.best === 0;
  streak.textContent =
    race.best === race.streak
      ? `${race.streak}s streak`
      : `${race.streak}s streak · best ${race.best}s`;
}

function result(ride: Ride | undefined, race: Race, elapsed: number): void {
  byId("race-result").textContent =
    ride?.status === "finished" && elapsed > 0
      ? `P${position(elapsed, race.meters)}/6 · ${race.points} pts · ${race.pickups} ${race.pickups === 1 ? "diamond" : "diamonds"} · ${(race.meters / 1000).toFixed(2)} km in game${ride.controlMode === "erg" ? ` · ${formatTime(race.best)} best streak` : ""}`
      : "";
}

export function mountArcade(refresh: () => void): (ride: Ride | undefined) => void {
  const draw = createScene(byId("street", HTMLCanvasElement));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const event = byId("race-event");
  const city = byId("city", HTMLSelectElement);
  const drawMap = createMap(byId("map", HTMLCanvasElement));
  addCourses(city);
  city.value = namedCourse(new URLSearchParams(location.search).get("city")) ?? "tour";
  const crowds = byId("crowds", HTMLButtonElement);
  crowds.setAttribute("aria-pressed", String(loadCrowds()));
  crowds.onclick = () => {
    const enabled = crowds.getAttribute("aria-pressed") !== "true";
    crowds.setAttribute("aria-pressed", String(enabled));
    saveCrowds(enabled);
    painted = false;
    refresh();
  };
  city.onchange = refresh;

  const dashboard = byId("dashboard-view");
  const arcade = byId("arcade-view");
  let view = true;

  let current: Ride | undefined;
  let circuit = new Circuit();
  let race = circuit.update([], 0);
  let until = 0;
  let lastPickup = -1;
  let previousTime = 0;
  let lastSample = 0;
  const distanceClock = new FrameClock();
  const timeClock = new FrameClock();
  let animation = 0;
  let painted = false;
  let hardSection = false;
  let lastStatus: Ride["status"] | undefined;
  let ambient = 0;
  let phase = startAngle;
  let cornerSpeed = 0;
  const display: Frame = {
    meters: 0,
    city: "Miami",
    still: reduced.matches,
    phase: Math.sin(startAngle),
    elapsed: 0,
    kit: loadKit(),
    boost: false,
  };

  // Preview animation only advances the environment, never the race clock.
  function previewFrame(time: number): void {
    if (time - previousTime < 80) {
      animation = requestAnimationFrame(previewFrame);
      return;
    }
    tick(time);
  }

  function tick(time: number): void {
    animation = 0;
    const running = current?.status === "riding" && !reduced.matches;
    const preview = !current || current.status === "ready";
    const dt = Math.max(0, Math.min(preview ? 0.12 : 0.08, (time - previousTime) / 1000));
    previousTime = time;

    const telemetry = current?.telemetry;
    const rpm = telemetry?.instantaneousCadenceRpm ?? 0;
    if (running) phase += (dt * rpm * Math.PI) / 30;
    display.effort = streetEffort(
      telemetry?.instantaneousCadenceRpm,
      telemetry?.instantaneousPowerWatts,
      current?.target,
      reduced.matches ? 0 : Math.sin(phase),
    );
    const elapsed = current?.elapsed ?? 0;
    const interval = elapsed - lastSample;
    display.meters = running
      ? distanceClock.sample(race.meters, interval, dt)
      : distanceClock.settle(race.meters);
    display.elapsed = running ? timeClock.sample(elapsed, interval, dt) : timeClock.settle(elapsed);
    lastSample = elapsed;
    display.still = reduced.matches;
    // Ease lean between sensor samples without changing distance or score.
    const speed = race.gameSpeedKph ?? 0;
    cornerSpeed = running ? speed + (cornerSpeed - speed) * Math.exp(-dt * 8) : speed;
    display.speedKph = cornerSpeed;
    if (preview && !reduced.matches) ambient += dt;
    display.ambient = preview ? ambient : display.elapsed;
    display.city = cityForLap(city.value, race.lap);
    display.pedalReach = Math.cos(phase);
    display.phase = Math.sin(phase);
    display.crowds = crowds.getAttribute("aria-pressed") === "true";
    display.hard = hardSection;
    display.boost = current?.status === "riding" && race.boostPercent > 0;
    display.pickupAge = display.elapsed - lastPickup;
    draw(display);
    painted = true;
    if (running && view) animation = requestAnimationFrame(tick);
    else if (preview && view && !reduced.matches) animation = requestAnimationFrame(previewFrame);
  }

  mountKitEditor(display.kit, (kit) => {
    display.kit = kit;
    painted = false;
    refresh();
  });
  dashboard.onclick = () => {
    view = false;
    refresh();
  };
  arcade.onclick = () => {
    view = true;
    refresh();
  };

  function advanceRace(ride: Ride | undefined, changed: boolean): void {
    const elapsed = ride?.elapsed ?? 0;
    const next = circuit.update(
      ride?.samples ?? [],
      ride?.distanceKm ?? 0,
      ride?.controlMode,
      ride?.elapsed,
    );
    const notice = changed ? "" : bonus(race, next);
    if (!changed && next.pickups > race.pickups) lastPickup = elapsed;
    race = next;
    const paused = ride?.status === "paused";
    const active = ride?.status === "riding";
    if (notice) {
      event.textContent = notice;
      until = elapsed + 1.5;
    }
    if (paused || !active || elapsed >= until || event.textContent === "PAUSED")
      event.textContent = paused ? "PAUSED" : "";
    if (view && ride?.active) drawMap(elapsed, race.meters);
    standings(ride, race, elapsed);
    bonuses(ride, race);
    result(ride, race, elapsed);
  }

  function schedule(changed: boolean, active: boolean): void {
    const cityName = cityForLap(city.value, race.lap);
    const label = byId("city-name");
    label.textContent = cityName;
    label.lang = cityName === "Nevşehir" ? "tr" : "";
    if (!view) return;
    const invalidated =
      !painted || changed || reduced.matches !== display.still || display.city !== cityName;
    if (invalidated) {
      cancelAnimationFrame(animation);
      animation = 0;
    }
    if (!animation && (invalidated || active || display.meters !== race.meters || display.boost))
      tick(performance.now());
  }

  return (ride) => {
    hardSection =
      ride?.controlMode === "terrain"
        ? ride.controlTarget >= 3
        : ride?.controlMode === "erg" &&
          !!ride.workout &&
          currentStep(ride.workout, ride.workoutElapsed).step.effort === "hard";
    const changed = ride !== current;
    current = ride;
    document.body.classList.toggle("arcade", view);
    dashboard.setAttribute("aria-pressed", String(!view));
    arcade.setAttribute("aria-pressed", String(view));

    if (changed) {
      circuit = new Circuit();
      event.textContent = "";
      until = 0;
      phase = startAngle;
      lastPickup = -1;
      cornerSpeed = 0;
      distanceClock.settle(0);
      timeClock.settle(0);
      lastSample = 0;
    }
    const statusChanged = lastStatus !== ride?.status;
    lastStatus = ride?.status;
    if (!view) {
      cancelAnimationFrame(animation);
      animation = 0;
      painted = false;
    }
    if (!ride && !changed && !view) return;
    if (
      !ride &&
      !changed &&
      painted &&
      display.city === cityForLap(city.value, 1) &&
      reduced.matches === display.still
    )
      return;
    advanceRace(ride, changed);
    schedule(changed || statusChanged, ride?.status === "riding");
  };
}
