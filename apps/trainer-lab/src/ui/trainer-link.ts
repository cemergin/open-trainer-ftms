import type { Ride } from "../ride";
import { SIGNAL_WINDOW_MS } from "../ride-signal";
import { downloadText, type Trainer, type CommandEvent } from "../services";
import { byId, text } from "./dom";

export function linkLabel(age: number | null): string {
  if (age === null) return "Waiting for data";
  if (age > SIGNAL_WINDOW_MS) return age > 5000 ? "No recent data" : "Data delayed";
  return "Live";
}
function ageLabel(age: number | null): string {
  return age === null ? "Not received" : (age / 1000).toFixed(1) + " s ago";
}

export function mountTrainerLink() {
  const dialog = byId("signal-dialog", HTMLDialogElement);
  const open = byId("signal-open");
  const rows = [
    "link-source",
    "link-control",
    "link-packets",
    "link-power",
    "link-cadence",
    "link-delays",
    "link-command",
  ] as const;
  let session: Ride | undefined;
  let trainer: Trainer | undefined;
  let unsubscribe: (() => void) | undefined;
  let last: CommandEvent | undefined;
  function show(): void {
    if (!session || !trainer) return;
    stop.hidden = !session.active;
    stop.disabled = byId("stop", HTMLButtonElement).disabled;
    const signal = session.signal;
    text(
      "link-source",
      (session.simulator ? "Demo" : "Bluetooth") + " · " + trainer.connection.current,
    );
    text("link-control", trainer.control.current);
    text("link-packets", String(signal.packets) + " · " + ageLabel(signal.age));
    text("link-power", ageLabel(signal.power));
    text("link-cadence", ageLabel(signal.cadence));
    text("link-delays", String(signal.gaps));
    text(
      "link-command",
      last
        ? "0x" +
            last.opcode.toString(16).padStart(2, "0") +
            " · " +
            last.phase +
            (last.latencyMs === undefined ? "" : " · " + String(Math.round(last.latencyMs)) + " ms")
        : "No commands",
    );
  }
  const stop = byId("link-stop", HTMLButtonElement);
  stop.onclick = () => {
    dialog.close();
    byId("stop").click();
  };
  open.onclick = () => {
    show();
    dialog.showModal();
  };
  byId("link-download").onclick = () => {
    show();
    const report = rows
      .map(
        (id) => (byId(id).previousElementSibling?.textContent ?? id) + " = " + byId(id).textContent,
      )
      .join("\n");
    downloadText(report, "trainer-signal.txt", "text/plain");
  };
  return (ride: Ride | undefined): void => {
    if (dialog.open && ride?.status === "interrupted") dialog.close();
    session = ride;
    if (trainer !== ride?.trainer) {
      unsubscribe?.();
      trainer = ride?.trainer;
      last = undefined;
      unsubscribe = trainer?.commandEvents.subscribe((event) => {
        last = event;
      });
    }
    open.hidden =
      !ride ||
      (trainer?.connection.current !== "ready" && !ride.active && ride.status !== "interrupted");
    if (!ride) return;
    const age = ride.signal.age;
    const ready = trainer?.connection.current === "ready";
    text("signal-open", ready ? "Signal · " + linkLabel(age) : "Signal · Offline");
    open.dataset.delayed = String(!ready || (age !== null && age > SIGNAL_WINDOW_MS));
    if (dialog.open) show();
  };
}
