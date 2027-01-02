// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { byId } from "../src/ui/dom";

it("clears telemetry and locks commands on simulator disconnect, then reconnects cleanly", async () => {
  vi.useFakeTimers();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  try {
    document.documentElement.innerHTML = readFileSync("lab.html", "utf8");
    await import("../src/lab");
    const button = (id: string): HTMLButtonElement => byId(id, HTMLButtonElement);
    const connect = button("connect-simulator");
    const power = byId("target-power", HTMLInputElement);
    const fault = byId("fault-mode", HTMLSelectElement);
    expect(power.disabled).toBe(true);
    fault.value = "disconnect-power";
    connect.click();
    await vi.advanceTimersByTimeAsync(500);
    expect(byId("connection-state").textContent).toBe("ready");
    expect(power.disabled).toBe(true);
    button("test-sequence").click();
    await vi.advanceTimersByTimeAsync(500);
    expect(byId("connection-state").textContent).toBe("disconnected");
    expect(byId("power").textContent).toBe("—");
    expect(power.disabled).toBe(true);
    expect(button("start").disabled).toBe(true);
    expect(button("stop").disabled).toBe(true);
    fault.value = "none";
    connect.click();
    await vi.advanceTimersByTimeAsync(500);
    button("request-control").click();
    await vi.advanceTimersByTimeAsync(500);
    expect(power.disabled).toBe(false);
    power.value = "90";
    byId("power-form", HTMLFormElement).requestSubmit();
    await vi.advanceTimersByTimeAsync(500);
    button("start").click();
    await vi.advanceTimersByTimeAsync(2000);
    expect(byId("activity-state").textContent).toBe("running");
    expect(Number(byId("power").textContent)).toBeGreaterThan(0);
    const panel = byId("scenarios", HTMLFieldSetElement);
    const simulate = (label: string): void => {
      const choice = Array.from(panel.querySelectorAll("button")).find(
        (item) => item.textContent === label,
      );
      if (!choice) throw new Error(`Missing simulator button ${label}`);
      choice.click();
    };
    expect(panel.disabled).toBe(false);
    simulate("105 W");
    simulate("+10 W");
    simulate("−10 rpm");
    await vi.advanceTimersByTimeAsync(250);
    expect(byId("power").textContent).toBe("115");
    expect(byId("cadence").textContent).toBe("75");
    for (const order of ["rpm → watts", "Watts → rpm", "Together"]) {
      simulate(order);
      await vi.advanceTimersByTimeAsync(250);
      expect(byId("power").textContent).toBe("115");
      expect(byId("cadence").textContent).toBe("75");
    }
    simulate("6 s dropout");
    await vi.advanceTimersByTimeAsync(5750);
    expect(byId("freshness").textContent).toBe("STALE DATA");
    expect(button("stop").disabled).toBe(false);
    await vi.advanceTimersByTimeAsync(250);
    expect(byId("freshness").textContent).toBe("LIVE DATA");
    expect(byId("power").textContent).toBe("115");
    power.value = "95";
    byId("power-form", HTMLFormElement).requestSubmit();
    await vi.advanceTimersByTimeAsync(2000);
    expect(byId("power").textContent).toBe("95");
    simulate("Run 25 s workout");
    await vi.advanceTimersByTimeAsync(5250);
    expect(byId("power").textContent).toBe("90");
    button("pause").click();
    await vi.advanceTimersByTimeAsync(250);
    expect(panel.disabled).toBe(true);
    button("start").click();
    await vi.advanceTimersByTimeAsync(2000);
    expect(byId("power").textContent).toBe("95");
    button("hold-chart").click();
    expect(byId("chart-status").textContent).toContain("frozen");
    button("stop").click();
    await vi.advanceTimersByTimeAsync(500);
    expect(byId("activity-state").textContent).toBe("idle");
    button("disconnect").click();
    await vi.advanceTimersByTimeAsync(500);
    expect(power.disabled).toBe(true);
    expect(byId("power").textContent).toBe("—");
  } finally {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  }
});
