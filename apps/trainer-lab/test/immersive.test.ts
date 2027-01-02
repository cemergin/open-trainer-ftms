// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { createMockTrainer } from "@open-trainer/ftms/testing";
import { Ride } from "../src/ride";
import { byId } from "../src/ui/dom";
import { mountImmersive } from "../src/ui/immersive";

it("uses the workout clock for the final three seconds and suppresses paused and open countdowns", () => {
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  vi.stubGlobal("scrollTo", vi.fn());
  const session = new Ride(createMockTrainer(), true);
  try {
    const update = mountImmersive();
    session.status = "riding";
    const count = byId("focus-countdown");
    update(session, 3.01);
    expect(count.hidden).toBe(true);
    for (const remaining of [3, 2.2, 2, 1.01, 1, 0.1]) {
      update(session, remaining);
      expect(count.hidden).toBe(false);
      expect(count.textContent).toBe(String(Math.ceil(remaining)));
    }
    byId("circuit-tip").textContent = "Pocket 12/60s this lap";
    session.elapsed = 9;
    update(session, 4);
    expect(byId("focus-race").textContent).toBe("Pocket 12/60s");
    session.status = "paused";
    session.workout = { name: "Clock", seconds: 900, steps: [] };
    session.workoutElapsed = 300;
    session.elapsed = 10;
    byId("remaining").textContent = "00:01";
    update(session, 1);
    expect(byId("focus-total").textContent).toBe("Ride 10:00 left");
    expect(byId("focus-left").textContent).toBe("Step 00:01 left");
    session.workout.seconds = 1200;
    update(session, 1);
    expect(byId("focus-total").textContent).toBe("Ride 15:00 left");
    expect(count.hidden).toBe(true);
    document.body.classList.add("open-ride");
    session.status = "riding";
    update(session, Infinity);
    expect(count.hidden).toBe(true);
    expect(byId("focus-extend").hidden).toBe(true);
    expect(byId("focus-total").textContent).toBe("Elapsed");
    update(undefined, 0);
  } finally {
    session.dispose();
    vi.unstubAllGlobals();
  }
});

it("keeps shortcuts out of forms and dialogs and forwards valid keys to the ride controls", () => {
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  vi.stubGlobal("scrollTo", vi.fn());
  document.body.classList.add("arcade");
  const session = new Ride(createMockTrainer(), true);
  const circuit = byId("circuit");
  circuit.scrollIntoView = vi.fn();
  byId("focus-pause").scrollIntoView = vi.fn();
  byId("stop").scrollIntoView = vi.fn();
  const update = mountImmersive();
  const key = (
    value: string,
    target: HTMLElement = document.body,
    options: KeyboardEventInit = {},
  ): void => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", { key: value, bubbles: true, cancelable: true, ...options }),
    );
  };
  const pause = byId("pause", HTMLButtonElement);
  const full = byId("fullscreen", HTMLButtonElement);
  const up = byId("power-up", HTMLButtonElement);
  const down = byId("power-down", HTMLButtonElement);
  const calls = [pause, full, up, down].map((control) => {
    control.hidden = control.disabled = false;
    return vi.spyOn(control, "click").mockImplementation(() => undefined);
  });
  try {
    key("p");
    session.status = "riding";
    update(session, 20);
    key("p", byId("base-power"));
    key("p", byId("duration"));
    for (const modifier of ["repeat", "isComposing", "ctrlKey", "altKey", "metaKey"])
      key("p", document.body, { [modifier]: true });
    const dialog = byId("share-dialog", HTMLDialogElement);
    dialog.open = true;
    key("p");
    dialog.open = false;
    expect(calls[0]).not.toHaveBeenCalled();
    for (const value of ["p", "f", "+", "-"]) key(value);
    for (const call of calls) expect(call).toHaveBeenCalledOnce();
    for (const cue of [byId("spoken-cues"), byId("audio-cues")]) {
      key("p", cue);
      key("Escape", cue);
      key(" ", cue);
    }
    expect(calls[0]).toHaveBeenCalledTimes(5);
    key("d", byId("audio-cues"));
    expect(document.body.classList.contains("immersive")).toBe(false);
    key("d");
    expect(document.body.classList.contains("immersive")).toBe(true);
    byId("menu-toggle").click();
    expect(byId("ride-options").hidden).toBe(false);
    circuit.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(byId("ride-options").hidden).toBe(true);
    const alert = byId("pulse-alert");
    alert.textContent = "Check effort";
    alert.hidden = false;
    byId("extension-status").textContent = "Ride extended";
    update(session, 10);
    expect(byId("focus-notice").textContent).toBe("Check effort");
    update(undefined, 0);
    key("p");
    expect(calls[0]).toHaveBeenCalledTimes(5);
  } finally {
    session.dispose();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
});
