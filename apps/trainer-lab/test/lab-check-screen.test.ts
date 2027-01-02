// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { byId } from "../src/ui/dom";

it("keeps Stop live, resets reports, handles disconnect and copies a sanitized check summary", async () => {
  vi.useFakeTimers();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  try {
    document.documentElement.innerHTML = readFileSync("lab.html", "utf8");
    await import("../src/lab");
    const button = (id: string): HTMLButtonElement => byId(id, HTMLButtonElement);
    const run = button("checks-run");
    const copy = button("checks-copy");
    expect(run.disabled).toBe(true);
    button("connect-simulator").click();
    await vi.advanceTimersByTimeAsync(500);
    expect(run.disabled).toBe(false);
    run.click();
    await vi.advanceTimersByTimeAsync(500);
    expect(run.disabled).toBe(true);
    expect(button("disconnect").disabled).toBe(true);
    expect(byId("scenarios", HTMLFieldSetElement).disabled).toBe(true);
    expect(button("stop").disabled).toBe(false);
    button("stop").click();
    await vi.advanceTimersByTimeAsync(300);
    expect(byId("checks-progress").textContent).toContain("cancelled");
    run.click();
    await vi.advanceTimersByTimeAsync(2400);
    expect(byId("checks-progress").textContent).toContain("Sequence complete");
    expect(copy.disabled).toBe(false);
    copy.click();
    await vi.advanceTimersByTimeAsync(50);
    const report = byId("checks-report", HTMLTextAreaElement);
    expect(report.hidden).toBe(false);
    expect(report.value).toContain("Stop accepted");
    expect(report.value).not.toContain("Simulated FTMS Trainer");
    expect(report.value).not.toContain("heartRate");
    expect(byId("qualification-progress").textContent).toContain("0 /");
    button("disconnect").click();
    await vi.advanceTimersByTimeAsync(300);
    byId("fault-mode", HTMLSelectElement).value = "disconnect-power";
    button("connect-simulator").click();
    await vi.advanceTimersByTimeAsync(300);
    expect(copy.disabled).toBe(true);
    expect(report.value).toBe("");
    run.click();
    await vi.advanceTimersByTimeAsync(500);
    expect(byId("checks-progress").textContent).toContain("unconfirmed");
    expect(run.disabled).toBe(true);
    expect(copy.disabled).toBe(false);
    expect(button("connect-simulator").disabled).toBe(false);
  } finally {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  }
});

it("requires fresh acknowledgement for a physical run and locks checks during motion", async () => {
  document.documentElement.innerHTML = readFileSync("lab.html", "utf8");
  const { mountCheckPanel } = await import("../src/lab-check-panel");
  const { LabControls } = await import("../src/lab-diagnostics");
  const { createTrainerConnection } = await import("../src/services");
  const trainer = createTrainerConnection(true);
  const physicalDesk = new LabControls(trainer, false);
  const panel = mountCheckPanel();
  const run = byId("checks-run", HTMLButtonElement);
  const consent = byId("checks-consent", HTMLInputElement);
  try {
    await trainer.connect();
    panel.update(physicalDesk, false);
    expect(byId("checks-safety").hidden).toBe(false);
    expect(run.disabled).toBe(true);
    consent.checked = true;
    panel.update(physicalDesk, false);
    expect(run.disabled).toBe(false);
    panel.update(physicalDesk, true);
    expect(run.disabled).toBe(true);
    expect(consent.checked).toBe(false);
    consent.checked = true;
    const moving = {
      ...trainer,
      telemetry: {
        ...trainer.telemetry,
        current: { timestamp: Date.now(), instantaneousCadenceRpm: 10 },
      },
    };
    panel.update(new LabControls(moving, false), false);
    expect(consent.checked).toBe(false);
    expect(run.disabled).toBe(true);
    expect(byId("checks-progress").textContent).toContain("bike to stop");
  } finally {
    await trainer.disconnect();
  }
});
