import { byId, text } from "./dom";
import type { Ride } from "../ride";
import { formatTime } from "../workout";
import { calorieEstimate } from "./recap";
import "./immersive.css";

const button = (id: string): HTMLButtonElement => byId(id, HTMLButtonElement);
const label = (id: string): string => byId(id).textContent;

function rideNotice(paused: boolean): string {
  const alerts = ["message", "pulse-alert"]
    .filter((id) => !byId(id).hidden)
    .map(label)
    .filter(Boolean);
  if (!byId("auto-pause").hidden) {
    const delay = label("auto-pause-countdown");
    alerts.push(delay.endsWith("s") ? "Auto-pause in " + delay : delay);
  }
  if (alerts.length) return alerts.join(" · ");
  for (const id of ["effort-confirm", "extension-status", "erg-guidance"]) {
    if (!byId(id).hidden && label(id)) return label(id);
  }
  if (paused) return "Paused · Changes apply when you resume";
  if (!byId("up-next").hidden && byId("up-next").dataset.soon === "true")
    return "Next · " + label("up-next-name") + " · " + label("up-next-detail");
  return "";
}

function renderReadouts(ride: Ride, paused: boolean, open: boolean, setting: string): void {
  text("focus-lap", label("race-position") + " · " + label("race-lap").replace(/ · .*/, ""));
  const lapGoal = label("circuit-tip").replace(" this lap", "");
  text(
    "focus-race",
    paused
      ? "ON HOLD"
      : label("race-event") || (Math.floor(ride.elapsed) % 12 >= 9 ? lapGoal : label("race-speed")),
  );
  text("focus-band", paused && !open ? label("elapsed") + " elapsed" : label("feedback-label"));
  text("focus-power", label("power"));
  text("focus-cadence", label("cadence"));
  text("focus-heart", String(ride.telemetry?.heartRateBpm ?? "—"));
  text(
    "focus-count",
    (ride.simulator ? "DEMO · " : "") +
      (paused ? "PAUSED" : open ? "FREE RIDE" : label("step-count")),
  );
  text("focus-name", label("step-name"));
  text("focus-goal", ride.controlMode === "erg" ? label("target-detail") : setting);
  text("focus-left", open ? label("elapsed") : "Step " + label("remaining") + " left");
  const total = ride.workout?.seconds;
  text(
    "focus-total",
    total && !open ? "Ride " + formatTime(total - ride.workoutElapsed) + " left" : "Elapsed",
  );
}

export function mountImmersive() {
  const body = document.body;
  const options = byId("ride-options");
  const toggle = button("menu-toggle");
  const circuit = byId("circuit");
  let active = false;
  let pinned = false;

  function menu(open: boolean): void {
    options.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (!open) pinned = false;
  }
  const bar = byId("ride-menu");
  toggle.onpointerenter = (e) => {
    if (e.pointerType === "mouse") menu(true);
  };
  toggle.onclick = () => {
    pinned = !pinned;
    menu(pinned);
  };
  bar.onpointerleave = () => {
    if (!pinned && !bar.matches(":focus-within")) menu(false);
  };
  bar.addEventListener("focusout", (e) => {
    // Label clicks briefly move focus to the document before toggling their input.
    if (e.relatedTarget instanceof Node && !bar.contains(e.relatedTarget)) menu(false);
  });
  document.addEventListener("pointerdown", (e) => {
    if (!options.hidden && !bar.contains(e.target as Node)) menu(false);
  });

  function focusMode(on: boolean): void {
    menu(false);
    body.classList.toggle("immersive", on);
    // Move the same checkboxes, including their permission handlers and opt-in state.
    byId(on ? "menu-coaching" : active ? "details-coaching" : "setup-coaching").append(
      byId("cue-options"),
    );
    if (on && body.classList.contains("arcade")) {
      circuit.scrollIntoView();
      button("focus-pause").focus({ preventScroll: true });
    } else window.scrollTo(0, 0);
  }
  button("focus-view").onclick = () => focusMode(true);
  button("details-view").onclick = () => focusMode(false);
  button("arcade-view").addEventListener("click", () => {
    if (active) focusMode(true);
  });
  button("dashboard-view").addEventListener("click", () => focusMode(false));
  button("focus-pause").onclick = () => button(button("pause").hidden ? "start" : "pause").click();
  for (const [from, to] of [
    ["focus-down", "power-down"],
    ["focus-up", "power-up"],
    ["focus-stop", "stop"],
    ["focus-extend", "extend-ride"],
    ["focus-full", "fullscreen"],
  ] as const)
    button(from).onclick = () => button(to).click();

  document.addEventListener("keydown", (e) => {
    if (
      !active ||
      e.defaultPrevented ||
      e.repeat ||
      e.isComposing ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      document.querySelector("dialog[open]") ||
      (e.target instanceof Element &&
        e.target.closest('input:not([type="checkbox"]),textarea,select,[contenteditable]'))
    )
      return;
    const key = e.key.toLowerCase();
    if (key === "d" && body.classList.contains("arcade"))
      focusMode(!body.classList.contains("immersive"));
    else if (
      key === "p" ||
      (key === "escape" && !document.fullscreenElement && !button("pause").hidden)
    ) {
      button("focus-pause").click();
      const action = body.classList.contains("immersive") ? button("focus-pause") : button("stop");
      action.scrollIntoView({ block: "nearest" });
    } else if (key === "f") button("fullscreen").click();
    else if (key === "+" || key === "-") button(key === "+" ? "power-up" : "power-down").click();
    else return;
    e.preventDefault();
  });

  return (ride: Ride | undefined, remaining: number) => {
    const live = !!ride?.active;
    button("focus-view").hidden = !live;
    if (live !== active) {
      active = live;
      focusMode(live && body.classList.contains("arcade"));
    }
    if (!ride || !live) return;
    const paused = ride.status === "paused";
    const open = body.classList.contains("open-ride");
    const setting = label("control-label") + " " + label("target") + " " + label("control-unit");
    text("focus-setting", setting);
    renderReadouts(ride, paused, open, setting);
    text("focus-pause", paused ? "Resume" : "Pause");
    button("focus-pause").disabled = paused
      ? button("start").disabled
      : Boolean(button("pause").hidden);
    button("focus-stop").disabled = button("stop").disabled;
    for (const side of ["down", "up"]) {
      const source = button("power-" + side);
      const proxy = button("focus-" + side);
      proxy.disabled = source.disabled;
      proxy.setAttribute("aria-label", source.getAttribute("aria-label") ?? side);
    }
    const energy = calorieEstimate(ride.workKj, ride.measuredSeconds, ride.elapsed);
    text("focus-energy", energy ? (ride.simulator ? "Demo · " : "Estimated · ") + energy : "");
    const extend = button("focus-extend");
    extend.hidden = open || button("extend-ride").hidden;
    extend.disabled = button("extend-ride").disabled;
    const count = Math.ceil(remaining);
    const countdown = byId("focus-countdown");
    countdown.hidden = ride.status !== "riding" || open || count < 1 || count > 3;
    if (!countdown.hidden) text("focus-countdown", String(count));
    const notice = rideNotice(paused);
    text("focus-notice", notice);
    byId("focus-notice").hidden = !notice;
  };
}
