import { closeCompletionPicker } from "./completion-picker";
import type { PlannedRide } from "../training-week";
import { byId } from "./dom";

type OpenWeek = (monday?: string, addition?: PlannedRide) => void;

// Swap the page within the connected document. A full navigation loses Web Bluetooth.
export function mountPlanPage(
  available: () => boolean,
  refreshWeek: OpenWeek,
  refreshRide: () => void,
  onReturn?: () => void,
): { enter: OpenWeek; close: () => void } {
  const open = byId("open-week");
  const panel = byId("week-panel");
  const ride = byId("ride-page");
  const title = document.title;
  function show(planning: boolean, monday?: string, addition?: PlannedRide): void {
    const changed = planning !== ride.hidden;
    if (changed) {
      ride.hidden = planning;
      panel.hidden = !planning;
      if (!planning) closeCompletionPicker();
      document.title = planning ? "Weekly plan — Open Trainer" : title;
      open.setAttribute("aria-pressed", String(planning));
    }
    if (planning && (changed || monday)) {
      refreshWeek(monday, addition);
      byId("week-title").focus({ preventScroll: changed });
    }
    if (changed) {
      refreshRide();
      window.scrollTo(0, 0);
    }
  }
  function close(): void {
    if (location.hash === "#plan")
      history.replaceState(null, "", location.pathname + location.search);
    show(false);
  }
  function sync(): void {
    if (location.hash === "#plan" && !available()) close();
    else show(location.hash === "#plan");
  }
  function enter(monday?: string, addition?: PlannedRide): void {
    if (!available()) return;
    if (location.hash !== "#plan") history.pushState(null, "", "#plan");
    show(true, monday, addition);
  }
  const openPlan = (): void => enter();
  open.onclick = openPlan;
  byId("loaded-week").onclick = openPlan;
  byId("return-week").onclick = onReturn ?? openPlan;
  byId("back-to-ride").onclick = () => {
    close();
    byId(byId("new-ride").hidden ? "step-name" : "summary-title").focus({ preventScroll: true });
  };
  for (const id of ["dashboard-view", "arcade-view", "history-link"])
    byId(id).addEventListener("click", close, true);
  window.addEventListener("hashchange", sync);
  sync();
  return { enter, close };
}
