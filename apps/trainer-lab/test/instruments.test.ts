import { afterEach, expect, it, vi } from "vitest";
import { controlDisplay, renderInstruments } from "../src/ui/instruments";

const state = { intensity: 105, resistanceIncrement: 2, controlTarget: 180 };
it("separates intensity from the commanded watts", () => {
  expect(controlDisplay({ ...state, controlMode: "erg" })).toMatchObject({
    value: 105,
    unit: "%",
    step: "5%",
  });
});
it("distinguishes negative road grade from resistance levels", () => {
  expect(controlDisplay({ ...state, controlMode: "terrain", controlTarget: -2 })).toMatchObject({
    value: -2,
    unit: "%",
    step: "0.5%",
  });
  expect(controlDisplay({ ...state, controlMode: "resistance", controlTarget: 0 })).toMatchObject({
    value: 0,
    unit: "level",
    step: "2",
  });
});

afterEach(() => vi.unstubAllGlobals());

class TestElement {
  textContent = "";
  hidden = false;
  disabled = false;
  dataset: Record<string, string> = {};
  classList = { toggle: vi.fn() };
  style = { setProperty: vi.fn() };
  setAttribute = vi.fn();
}
function instrumentFixture(): (id: string) => TestElement {
  const elements = new Map<string, TestElement>();
  function get(id: string): TestElement {
    const element = elements.get(id) ?? new TestElement();
    elements.set(id, element);
    return element;
  }
  vi.stubGlobal("HTMLElement", TestElement);
  vi.stubGlobal("HTMLButtonElement", TestElement);
  vi.stubGlobal("document", { getElementById: get, body: new TestElement() });
  return get;
}

const active = {
  ...state,
  controlMode: "erg" as const,
  connected: true,
  source: "trainer",
  simulator: false,
  status: "riding" as const,
  target: 113,
  elapsed: 12,
  duration: 900,
  distanceKm: 1.256,
  remaining: 80,
  referenceWatts: 110,
  autoPause: null,
  busy: false,
  settling: false,
  telemetry: {
    timestamp: 13000,
    instantaneousPowerWatts: 113,
    instantaneousSpeedKph: 24,
    instantaneousCadenceRpm: 85,
  },
};
it("keeps actual watts, target, intensity, speed and the valid integer range distinct", () => {
  const get = instrumentFixture();
  renderInstruments(active);
  expect(get("target-detail").textContent).toBe("Target 113 W");
  expect(get("power").textContent).toBe("113");
  expect(get("target").textContent).toBe("105");
  expect(get("live-speed").textContent).toBe("24.0");
  expect(get("pocket-range").textContent).toBe("108–118 W");
  expect(get("ride-feedback").dataset.band).toBe("pocket");
  expect(get("elapsed").textContent).toBe("00:12");
  expect(get("remaining").textContent).toBe("01:20");
  expect(document.body.dataset.pocket).toBe("pocket");
  renderInstruments({ ...active, target: 131 });
  expect(document.body.dataset.pocket).toBe("below");
  renderInstruments({ ...active, target: 86 });
  expect(document.body.dataset.pocket).toBe("above");
  renderInstruments({ ...active, target: 131, settling: true });
  expect(document.body.dataset.pocket).toBe("waiting");
  renderInstruments({ ...active, target: 0 });
  expect(get("feedback-label").textContent).toBe("Zero-watt interval");
  expect(get("ride-feedback").dataset.band).toBe("waiting");
  renderInstruments({ ...active, intensity: 150, telemetry: null, autoPause: 0 });
  expect(get("power-up").disabled).toBe(true);
  expect(get("power").textContent).toBe("—");
  expect(get("auto-pause-countdown").textContent).toBe("Pausing…");
  expect(get("ride-feedback").dataset.band).toBe("waiting");
  renderInstruments({
    ...active,
    status: "paused",
    intensity: 50,
    simulator: true,
    telemetry: { timestamp: 14000, instantaneousPowerWatts: 0 },
  });
  expect(get("power-down").disabled).toBe(true);
  expect(get("feedback-label").textContent).toBe("Ride paused");
  expect(get("power").textContent).toBe("0");
  expect(get("auto-pause").hidden).toBe(true);
});
it.each(["resistance", "terrain"] as const)("removes ERG targets in %s mode", (controlMode) => {
  const get = instrumentFixture();
  renderInstruments({
    ...active,
    controlMode,
    duration: null,
    busy: true,
    referenceWatts: undefined,
    source: "external",
  });
  expect(get("target-detail").hidden).toBe(true);
  expect(get("remaining-label").textContent).toBe("DISTANCE");
  expect(get("remaining").textContent).toBe("1.26 km");
  expect(get("power-up").disabled).toBe(true);
  expect(get("power-down").disabled).toBe(true);
  expect(get("power-caption").textContent).toContain("external");
  renderInstruments({ ...active, controlMode, source: "none" });
  expect(get("power-caption").textContent).toBe("Power source is off");
  renderInstruments({ ...active, controlMode, connected: false, status: "ready", telemetry: null });
  expect(get("power-caption").textContent).toBe("Trainer offline");
});
