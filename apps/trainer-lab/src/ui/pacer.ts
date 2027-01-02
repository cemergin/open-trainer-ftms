import type { Race } from "../arcade";
import { medals, personalBest, type Ghost } from "../personal-best";
import type { Ride } from "../ride";
import { fullRide, listRides } from "../services";
import { byId, text } from "./dom";

function badgeLabel(race: Race, simulator: boolean): string {
  const earned = medals.filter((m) => m.earned(race)).map((m) => m.name);
  if (!earned.length) return "";
  return (simulator ? "Demo badges · " : "Badges · ") + earned.join("  /  ");
}

export function mountPacer() {
  const button = byId("pb-toggle");
  let enabled = true;
  let current: Ride | undefined;
  let ghost: Ghost | undefined;
  let message = "";
  let request = 0;
  button.onclick = () => {
    enabled = !enabled;
    button.setAttribute("aria-pressed", String(enabled));
    text("pb-toggle", enabled ? "PB ghost on" : "PB ghost off");
  };
  function load(ride: Ride): void {
    const workout = ride.workout;
    if (
      !enabled ||
      !workout?.seconds ||
      workout.sessionId === "ftp-test" ||
      workout.name === "Guided demo"
    )
      return;
    const id = ++request;
    const { startedAt, simulator, controlMode, routeId } = ride;
    void personalBest(
      listRides(),
      { startedAt, simulator, controlMode, routeId, workout },
      fullRide,
      () => request !== id,
    )
      .then((result) => {
        if (id === request) ghost = result;
      })
      .catch(() => {
        if (id === request) message = "Ghost unavailable";
      });
  }
  return (ride: Ride | undefined, race: Race): number | null => {
    const session = ride?.workout ? ride : undefined;
    if (current !== session) {
      current = session;
      ghost = undefined;
      message = "";
      request++;
      if (current) load(current);
    }
    const noSkips = ride && ride.workoutElapsed <= ride.elapsed + 0.001;
    const meters =
      ride?.active && noSkips && ghost && ride.workout?.seconds === ghost.ride.plan?.seconds
        ? ghost.at(ride.elapsed)
        : null;
    const delta = Math.round(race.meters - (meters ?? 0));
    const label =
      meters === null
        ? message
        : "PB · " + String(Math.abs(delta)) + " m " + (delta >= 0 ? "ahead" : "behind");
    text("pb-gap", label);
    byId("pb-gap").hidden = !ride?.active || !label;
    const complete =
      ride?.status === "finished" &&
      noSkips &&
      ride.workout?.seconds &&
      ride.elapsed >= ride.workout.seconds - 0.001;
    text("race-medals", complete ? badgeLabel(race, ride.simulator) : "");
    return meters;
  };
}
