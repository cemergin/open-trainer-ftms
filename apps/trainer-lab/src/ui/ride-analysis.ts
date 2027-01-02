import { comparable, personalBest } from "../personal-best";
import { analyzeRide, zoneRange } from "../analysis";
import { intervals, powerSummary, efficiencyChange, type IntervalResult } from "../ride-insights";
import { savedFtp, fullRide } from "../services";
import type { RideRecord } from "../ride";
import { formatTime } from "../workout";
import { showTestResult } from "./test-result";
import { byId } from "./dom";
const NS = "http://www.w3.org/2000/svg";
export function checkAnalysis(records: readonly RideRecord[]): void {
  const analysis = byId("analysis-panel");
  const saved = new Set(records.map((r) => r.startedAt));
  const compared = byId("compare-ride", HTMLSelectElement);
  if (
    !saved.has(analysis.dataset.startedAt ?? "") ||
    Array.from(compared.options).some((option) => option.value && !saved.has(option.value))
  )
    analysis.hidden = true;
}
export function showAnalysis(record: RideRecord, records: RideRecord[]): void {
  showTestResult("analysis-ftp-result", record);
  const panel = byId("analysis-panel", HTMLDetailsElement);
  const select = byId("compare-ride", HTMLSelectElement);
  select.replaceChildren(new Option("No comparison", ""));
  const matches = document.createElement("optgroup");
  matches.label = "Same workout and mode";
  const others = document.createElement("optgroup");
  others.label = "Other rides";
  const { startedAt, simulator, controlMode, routeId, plan: workout } = record;
  const challenge = workout ? { startedAt, simulator, controlMode, routeId, workout } : undefined;
  const prior: RideRecord[] = [];
  for (const other of records) {
    if (other.startedAt === record.startedAt || other.simulator !== record.simulator) continue;
    const same = challenge && comparable(other, challenge);
    if (same && Date.parse(other.startedAt) < Date.parse(startedAt)) prior.push(other);
    const group = same ? matches : others;
    group.append(
      new Option(
        other.name +
          " · " +
          new Date(other.startedAt).toLocaleString(undefined, {
            dateStyle: "medium",
            timeStyle: "short",
          }),
        other.startedAt,
      ),
    );
  }
  for (const group of [matches, others]) if (group.childElementCount) select.append(group);
  const baseline = record.ftpAtStart === undefined ? savedFtp() : record.ftpAtStart;
  byId("analysis-ftp", HTMLInputElement).value = baseline?.toString() ?? "";
  let compare: RideRecord | undefined;
  const render = (): void => renderAnalysis(record, compare);
  let request = 0;
  const best = byId("compare-pb", HTMLButtonElement);
  best.hidden =
    !prior.length || workout?.sessionId === "ftp-test" || workout?.name === "Guided demo";
  best.disabled = false;
  select.onchange = () => {
    request++;
    best.disabled = false;
    const selected = records.find((other) => other.startedAt === select.value);
    compare = selected;
    render();
    if (selected && !selected.samples.length)
      void fullRide(selected)
        .then((full) => {
          if (
            compare === selected &&
            select.value === full.startedAt &&
            select.onchange === onSelect
          ) {
            compare = full;
            render();
          }
        })
        .catch(() => {
          if (select.onchange === onSelect && selected === compare)
            byId("analysis-note").textContent =
              "Could not load the comparison. Reload and try again.";
        });
  };
  const onSelect = select.onchange;
  best.onclick = async () => {
    if (!challenge) return;
    const id = ++request;
    const cancelled = (): boolean =>
      id !== request || select.onchange !== onSelect || Boolean(panel.hidden);
    best.disabled = true;
    try {
      const ghost = await personalBest(prior, challenge, fullRide, cancelled);
      if (cancelled()) return;
      if (!ghost) {
        byId("analysis-note").textContent = "No earlier match has a recorded Arcade distance.";
        return;
      }
      compare = ghost.ride;
      select.value = compare.startedAt;
      render();
    } catch {
      if (!cancelled())
        byId("analysis-note").textContent =
          "Could not read the prior best. Choose a saved ride to compare.";
    } finally {
      if (!cancelled()) best.disabled = false;
    }
  };
  byId("analysis-ftp", HTMLInputElement).oninput = render;
  panel.hidden = false;
  panel.dataset.startedAt = record.startedAt;
  panel.open = true;
  panel.querySelector("summary")?.focus({ preventScroll: true });
  render();
  panel.scrollIntoView({ block: "start" });
}
function renderAnalysis(record: RideRecord, compare?: RideRecord): void {
  byId("analysis-title").textContent = `${record.simulator ? "Demo · " : ""}${record.name}`;
  const ftp = byId("analysis-ftp", HTMLInputElement);
  const hasFtp = ftp.checkValidity() && Boolean(ftp.value);
  const analysis = analyzeRide(record, hasFtp ? ftp.valueAsNumber : undefined);
  const metrics = byId("analysis-metrics");
  metrics.replaceChildren();
  const values: [string, string][] = [
    ["Time with power data", formatTime(Math.floor(analysis.measuredSeconds))],
    [
      "In the pocket",
      analysis.targetSeconds
        ? `${Math.round((100 * analysis.onTargetSeconds) / analysis.targetSeconds)}%`
        : "—",
    ],
    ["Target error", analysis.targetError !== null ? `${Math.round(analysis.targetError)} W` : "—"],
    [
      "Cadence spread",
      analysis.cadenceDeviation !== null ? `±${Math.round(analysis.cadenceDeviation)} rpm` : "—",
    ],
    ["Peak power", analysis.peakPower !== null ? `${Math.round(analysis.peakPower)} W` : "—"],
  ];
  if ((record.controlMode ?? "erg") === "erg")
    values.push(
      ["Scored time", formatTime(Math.round(analysis.targetSeconds))],
      ["ERG held or building", formatTime(Math.round(analysis.heldSeconds))],
      ["Settling", formatTime(Math.round(analysis.settlingSeconds))],
    );
  const power = powerSummary(record, hasFtp ? ftp.valueAsNumber : undefined);
  if (power) values.push(["Weighted power", String(Math.round(power.weighted)) + " W"]);
  if (power?.factor !== undefined && power.load !== undefined)
    values.push(
      ["Intensity factor", power.factor.toFixed(2)],
      ["Estimated load", power.load.toFixed(1)],
    );
  const drift = efficiencyChange(record);
  if (drift !== null) values.push(["Power / HR drift", drift.toFixed(1) + "%"]);
  for (const [label, value] of values) {
    const item = document.createElement("div");
    const title = document.createElement("small");
    const number = document.createElement("strong");
    title.textContent = label;
    number.textContent = value;
    item.append(title, number);
    metrics.append(item);
  }
  const zones = byId("analysis-zones");
  zones.replaceChildren();
  if (!hasFtp)
    zones.textContent = ftp.validity.valid
      ? "Enter your FTP to show power zones."
      : "Enter a whole number from 25 to 600 W.";
  if (hasFtp)
    analysis.zones.forEach((seconds, index) => {
      const row = document.createElement("div");
      row.className = "zone-row";
      const label = document.createElement("span");
      label.textContent = `Z${index + 1} · ${zoneRange(index, ftp.valueAsNumber)}`;
      const track = document.createElement("div");
      track.className = "zone-track";
      const bar = document.createElement("i");
      bar.style.width = `${(100 * seconds) / Math.max(1, analysis.measuredSeconds)}%`;
      bar.dataset.zone = String(index + 1);
      track.append(bar);
      const value = document.createElement("span");
      value.textContent = formatTime(Math.floor(seconds));
      row.append(label, track, value);
      zones.append(row);
    });
  const rows = intervals(record);
  renderIntervals(rows);
  drawChart(record, rows, compare);
  byId("analysis-note").textContent =
    `${record.samples.length} samples · gaps stay empty · target accuracy excludes ERG holds, builds and 5 s after planned changes over 10% · ${record.controlMode ?? "erg"} mode. ${hasFtp ? `Zones based on ${ftp.value} W FTP.` : ""}${compare ? ` Comparison: ${compare.name}, ${compare.averagePower ?? "—"} W average vs ${record.averagePower ?? "—"} W, ${formatTime(Math.floor(compare.seconds))} vs ${formatTime(Math.floor(record.seconds))}.` : ""}`;
}
function chartLegend(
  erg: boolean,
  comparison: boolean,
  maximum: number,
  showPlan: boolean,
): HTMLElement {
  const legend = document.createElement("div");
  legend.className = "analysis-legend";
  function key(label: string, color: string): void {
    const item = document.createElement("span");
    item.textContent = label;
    item.style.color = color;
    legend.append(item);
  }
  key("━ Power", "var(--color-accent)");
  if (erg) key(showPlan ? "┄ Trainer target" : "┄ ERG target", "var(--color-text-muted)");
  if (showPlan) key("┅ Planned target", "var(--color-lilac)");
  if (comparison) key("··· Comparison", "var(--color-power-below)");
  key(`0–${maximum} W`, "var(--color-text-secondary)");
  return legend;
}

function chartAxes(svg: SVGSVGElement, maximum: number, time: string): HTMLElement {
  const scale = document.createElement("div");
  scale.className = "analysis-scale";
  for (const value of ["00:00", "Active time", time]) {
    const tick = document.createElement("span");
    tick.textContent = value;
    scale.append(tick);
  }
  for (const fraction of [0, 0.5, 1]) {
    const y = String(190 - fraction * 175);
    const tick = document.createElementNS(NS, "text");
    tick.setAttribute("x", "2");
    tick.setAttribute("y", y);
    tick.textContent = `${Math.round(maximum * fraction)} W`;
    svg.append(tick);
    const rule = document.createElementNS(NS, "line");
    rule.setAttribute("x1", "48");
    rule.setAttribute("x2", "800");
    rule.setAttribute("y1", y);
    rule.setAttribute("y2", y);
    rule.setAttribute("stroke", "var(--color-border)");
    svg.append(rule);
  }
  return scale;
}

function renderIntervals(rows: IntervalResult[]): void {
  const container = byId("interval-results");
  container.replaceChildren();
  if (!rows.length) return;
  const table = document.createElement("table");
  table.createCaption().textContent = "Recorded intervals · measured averages";
  const header = table.createTHead().insertRow();
  for (const name of ["Interval", "Time", "Power", "Cadence", "Heart rate"]) {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = name;
    header.append(cell);
  }
  const body = table.createTBody();
  const metric = (value: number | null, unit: string): string =>
    value === null ? "—" : String(Math.round(value)) + " " + unit;
  for (const row of rows) {
    const line = body.insertRow();
    for (const cell of [
      String(row.index + 1) + " · " + row.name,
      formatTime(Math.round(row.end - row.start)),
      metric(row.watts, "W"),
      metric(row.cadence, "rpm"),
      metric(row.heart, "bpm"),
    ])
      line.insertCell().textContent = cell;
  }
  container.append(table);
}

function drawChart(record: RideRecord, rows: IntervalResult[], compare?: RideRecord): void {
  const container = byId("analysis-chart");
  container.replaceChildren();
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 800 200");
  svg.setAttribute("role", "img");
  const erg = (record.controlMode ?? "erg") === "erg";
  let maximum = 100;
  for (const item of [record, compare])
    for (const sample of item?.samples ?? [])
      maximum = Math.max(
        maximum,
        sample.watts ?? 0,
        item === record && erg ? Math.max(sample.target, sample.plannedTarget ?? 0) : 0,
      );
  const duration = Math.max(1, record.seconds, compare?.seconds ?? 0);
  const time = formatTime(Math.floor(duration));
  svg.setAttribute(
    "aria-label",
    `Power over active time, 0 to ${maximum} W over ${time}. Gaps indicate missing readings.`,
  );
  const showPlan =
    erg &&
    record.samples.some((s) => s.plannedTarget !== undefined && s.plannedTarget !== s.target);
  const legend = chartLegend(erg, Boolean(compare), maximum, showPlan);
  for (const [i, row] of rows.entries()) {
    if (i % 2) continue;
    const band = document.createElementNS(NS, "rect");
    band.setAttribute("x", String(48 + (row.start / duration) * 752));
    band.setAttribute("width", String(((row.end - row.start) / duration) * 752));
    band.setAttribute("y", "15");
    band.setAttribute("height", "175");
    band.setAttribute("fill", "var(--color-surface-raised)");
    svg.append(band);
  }
  const scale = chartAxes(svg, maximum, time);
  const add = (
    item: RideRecord,
    metric: "watts" | "target" | "plannedTarget",
    color: string,
    dash: string,
  ): void => {
    let path = "",
      previous = -Infinity;
    for (const sample of item.samples) {
      const watts = sample[metric] ?? null;
      if (watts === null) {
        previous = -Infinity;
        continue;
      }
      path += `${sample.seconds - previous <= 5 ? "L" : "M"}${(48 + (sample.seconds / duration) * 752).toFixed(1)},${(190 - (Math.max(0, watts) / maximum) * 175).toFixed(1)} `;
      previous = sample.seconds;
    }
    const line = document.createElementNS(NS, "path");
    line.setAttribute("d", path);
    line.setAttribute("fill", "none");
    line.setAttribute("stroke", color);
    line.setAttribute("stroke-width", "2");
    if (dash) line.setAttribute("stroke-dasharray", dash);
    svg.append(line);
  };
  if (showPlan) add(record, "plannedTarget", "var(--color-lilac)", "12 6");
  if (erg) add(record, "target", "var(--color-text-muted)", "6 4");
  if (compare) add(compare, "watts", "var(--color-power-below)", "2 3");
  add(record, "watts", "var(--color-accent)", "");
  container.append(legend, svg, scale);
}
