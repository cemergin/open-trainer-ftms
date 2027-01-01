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
