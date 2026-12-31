import { FrameClock } from "./animation";
import { loadKit } from "../services";
import { mountKitEditor } from "./kit-editor";
import { Circuit, boostSeconds, circuitMeters, position, type Race } from "../arcade";
import type { Ride } from "../ride";
import { formatTime } from "../workout";
import { createScene, type Frame } from "./circuit-art";
import { cities, cityForLap, createMap } from "./circuit-map";
import { byId } from "./dom";

function bonus(previous: Race, current: Race): string {
  if (current.lap > previous.lap) return `LAP ${current.lap}`;
  if (current.pickups > previous.pickups) return "DIAMOND +50";
  if (Math.floor(current.streak / boostSeconds) > Math.floor(previous.streak / boostSeconds))
    return "SLIPSTREAM +100";
  return "";
}

export function mountArcade(refresh: () => void): (ride: Ride | undefined) => void {
  const draw = createScene(byId("street", HTMLCanvasElement));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const event = byId("race-event");
  const city = byId("city", HTMLSelectElement);
  const drawMap = createMap(byId("map", HTMLCanvasElement));
  for (const name of cities) city.add(new Option(name, name));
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
  let phase = 0;
  const display: Frame = {
    meters: 0,
    city: "Miami",
    still: reduced.matches,
    phase: 0,
    elapsed: 0,
    kit: loadKit(),
    boost: false,
  };

  function tick(time: number): void {
    animation = 0;
    const running = current?.status === "riding" && !reduced.matches;
    const dt = Math.max(0, Math.min(0.08, (time - previousTime) / 1000));
    previousTime = time;

    const rpm = current?.telemetry?.instantaneousCadenceRpm ?? 0;
    if (running) phase += (dt * rpm * Math.PI) / 30;
    const elapsed = current?.elapsed ?? 0;
    const interval = elapsed - lastSample;
    display.meters = running
      ? distanceClock.sample(race.meters, interval, dt)
      : distanceClock.settle(race.meters);
    display.elapsed = running ? timeClock.sample(elapsed, interval, dt) : timeClock.settle(elapsed);
    lastSample = elapsed;
    display.still = reduced.matches;
    display.city = cityForLap(city.value, race.lap);
    display.pedalReach = reduced.matches ? 1 : Math.cos(phase);
    display.phase = reduced.matches ? 0 : Math.sin(phase);
    display.boost = current?.status === "riding" && race.boostPercent > 0;
    display.pickupAge = display.elapsed - lastPickup;
    draw(display);
    painted = true;
    if (running && view) animation = requestAnimationFrame(tick);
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

  return (ride) => {
    const changed = ride !== current;
    current = ride;
    document.body.classList.toggle("arcade", view);
    dashboard.setAttribute("aria-pressed", String(!view));
    arcade.setAttribute("aria-pressed", String(view));

    if (changed) {
      circuit = new Circuit();
      event.textContent = "";
      until = 0;
      phase = 0;
      lastPickup = -1;
      distanceClock.settle(0);
      timeClock.settle(0);
      lastSample = 0;
    }
    if (!ride && !changed && painted && display.city === cityForLap(city.value, 1)) return;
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
    if (view) drawMap(elapsed, race.meters);
    const cityName = cityForLap(city.value, race.lap);
    byId("city-name").textContent = cityName;
    const paused = ride?.status === "paused";
    const active = ride?.status === "riding";
    if (notice) {
      event.textContent = notice;
      until = elapsed + 1.5;
    }
    if (paused || !active || elapsed >= until || event.textContent === "PAUSED")
      event.textContent = paused ? "PAUSED" : "";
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
    const bonusLabel = byId("boost");
    bonusLabel.hidden = !active;
    bonusLabel.textContent =
      race.boostPercent > 0
        ? `⚡ +${race.boostPercent}% SPEED`
        : ride?.controlMode === "erg"
          ? `BOOST  ${Math.min(race.streak, boostSeconds)}/${boostSeconds}s`
          : "POWER BOOST";
    bonusLabel.classList.toggle("charged", race.boostPercent > 0);
    const streak = byId("streak");
    streak.hidden = ride?.controlMode !== "erg" || !ride.active;
    streak.textContent = `${race.streak}s streak · best ${race.best}s`;
    byId("race-result").textContent =
      ride?.status === "finished" && elapsed > 0
        ? `P${position(elapsed, race.meters)}/6 · ${race.points} pts · ${race.pickups} ${race.pickups === 1 ? "diamond" : "diamonds"} · ${(race.meters / 1000).toFixed(2)} km in game${ride.controlMode === "erg" ? ` · ${formatTime(race.best)} best streak` : ""}`
        : "";
    if (!view || !active || changed) {
      cancelAnimationFrame(animation);
      animation = 0;
    }
    if (
      view &&
      !animation &&
      (!painted ||
        active ||
        changed ||
        display.meters !== race.meters ||
        display.city !== cityName ||
        display.boost)
    )
      tick(performance.now());
  };
}
