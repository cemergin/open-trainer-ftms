import { checkPlan, LabCheckRun, moving } from "./lab-checks";
import type { LabControls } from "./lab-diagnostics";
import { copyText } from "./services";
import { byId, text } from "./ui/dom";

export function mountCheckPanel(): {
  reset: () => void;
  update: (desk: LabControls | undefined, blocked: boolean) => void;
  start: (desk: LabControls) => Promise<boolean>;
  cancel: (reason?: string) => boolean;
} {
  const consent = byId("checks-consent", HTMLInputElement);
  const run = byId("checks-run", HTMLButtonElement);
  const copy = byId("checks-copy", HTMLButtonElement);
  const output = byId("checks-report", HTMLTextAreaElement);
  let last: LabCheckRun | undefined;
  let active: LabCheckRun | undefined;
  let source = "";
  let preview: ReturnType<typeof checkPlan> | undefined;

  function draw(plan: ReturnType<typeof checkPlan>): void {
    const rows = byId("checks-results");
    rows.replaceChildren();
    for (const row of plan) {
      const item = document.createElement("li");
      const title = document.createElement("strong");
      title.textContent = row.label;
      const detail = document.createElement("span");
      detail.textContent = row.detail;
      const status = document.createElement("span");
      status.dataset.result = row.result;
      status.textContent =
        row.result + (row.elapsedMs === undefined ? "" : ` · ${row.elapsedMs} ms`);
      item.append(title, detail, status);
      rows.append(item);
    }
  }

  function repaint(): void {
    if (!last) return;
    const rows = [...last.checks, last.stop];
    draw(rows);
    const missing = ["power", "cadence", "speed", "resistance"].filter(
      (field) => !last?.seen.has(field),
    );
    const sensors = `${last.packets} new packets after Start · Reported ${[...last.seen].join(", ") || "no fields"}${missing.length ? " · Missing " + missing.join(", ") : ""}`;
    text("checks-sensors", sensors);
    text("checks-progress", `${source} · ${last.status}`);
    output.value = [
      `Open Trainer · ${source} · ${__SOURCE_COMMIT__.slice(0, 8)}`,
      last.status,
      ...rows.map((row) =>
        [
          row.label,
          row.detail,
          row.result,
          row.elapsedMs === undefined ? "" : `${row.elapsedMs} ms`,
        ]
          .join(" ")
          .trim(),
      ),
      sensors,
      "Protocol checks only. Physical response and resistance release unverified.",
    ].join("\n");
  }

  copy.onclick = () =>
    void copyText(output.value).then(
      () => {
        text("checks-copied", "Report copied.");
      },
      () => {
        output.hidden = false;
        output.focus();
        output.select();
        text("checks-copied", "Use the device’s Copy command.");
      },
    );

  function reset(): void {
    last = undefined;
    preview = undefined;
    consent.checked = false;
    output.hidden = true;
    output.value = "";
    text("checks-copied", "");
    text("checks-sensors", "");
    draw([]);
  }
  function update(desk: LabControls | undefined, blocked: boolean): void {
    const ready = desk?.trainer.connection.current === "ready";
    const physical = ready && !desk.simulator;
    const idle = ready && desk.trainer.activity.current === "idle";
    const motion = physical && moving(desk.trainer.telemetry.current);
    if (blocked || !idle || motion) consent.checked = false;
    byId("checks-safety").hidden = !physical;
    consent.disabled = blocked || !idle || motion || last?.stop.result === "Failed";
    copy.disabled = !last || Boolean(active);
    if (ready && !preview && desk.trainer.capabilities.current) {
      preview = checkPlan(desk.trainer);
      draw(preview);
    } else if (!ready && preview) {
      preview = undefined;
      if (!last) draw([]);
    }
    const available = preview?.some((check) => check.send);
    run.disabled = consent.disabled || !available || (physical && !consent.checked);
    if (last) return;
    text(
      "checks-progress",
      !ready
        ? "Connect a trainer or use the simulator."
        : !idle
          ? "Stop the current activity first."
          : !available
            ? "No available low target. No commands will be sent."
            : motion
              ? "Wait for the bike to stop moving."
              : physical
                ? "Check the targets and confirm setup before running."
                : "Simulator ready. No physical trainer control.",
    );
  }
  async function start(desk: LabControls): Promise<boolean> {
    if (run.disabled || active) return false;
    source = desk.simulator ? "Simulator" : "Bluetooth";
    active = last = new LabCheckRun(desk, repaint);
    copy.disabled = true;
    output.hidden = true;
    text("checks-copied", "");
    const confirmed = consent.checked;
    consent.checked = false;
    try {
      return await active.run(confirmed);
    } finally {
      active = undefined;
      repaint();
    }
  }
  function cancel(reason?: string): boolean {
    if (!active) return false;
    active.cancel(reason);
    return true;
  }
  return { reset, update, start, cancel };
}
