import type { RideRecord } from "../ride";
import { rideOutcome } from "../ride-plan";
import { formatTime } from "../workout";
import { byId, text } from "./dom";
import { rideScore } from "./ride-score";

function choice(ride: RideRecord): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ride-card";
  const date = document.createElement("strong");
  date.textContent = new Date(ride.startedAt).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const detail = document.createElement("span");
  detail.className = "ride-detail";
  detail.textContent = [
    formatTime(Math.floor(ride.seconds)),
    ride.controlMode?.toUpperCase(),
    ride.averagePower === null ? "" : String(ride.averagePower) + " W avg",
    ride.effortRating ? "Effort " + String(ride.effortRating) + "/10" : "",
    rideOutcome(ride) === "Finished with skips" ? "With skips" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  button.append(date, rideScore(ride), detail);
  return button;
}

export function closeCompletionPicker(): void {
  const dialog = byId("completion-picker", HTMLDialogElement);
  if (dialog.open) dialog.close();
}

export function chooseRecording(
  workout: string,
  choices: RideRecord[],
  select: (ride: RideRecord) => void,
): void {
  const dialog = byId("completion-picker", HTMLDialogElement);
  text("completion-workout", workout);
  const list = byId("completion-choices");
  list.replaceChildren(
    ...choices.map((ride) => {
      const button = choice(ride);
      button.onclick = () => {
        dialog.close();
        select(ride);
      };
      return button;
    }),
  );
  dialog.onclose = () => {
    if (!dialog.open) list.replaceChildren();
  };
  dialog.showModal();
}
