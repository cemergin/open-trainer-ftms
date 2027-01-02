import { byId } from "./dom";

// Swap the page within the connected document. A full navigation loses Web Bluetooth.
export function mountPlanPage(
  available: () => boolean,
  refreshWeek: () => void,
  refreshRide: () => void,
): () => void {
  const open = byId("open-week");
  const panel = byId("week-panel");
  const ride = byId("ride-page");
  const title = document.title;
  function show(planning: boolean): void {
    if (planning === ride.hidden) return;
    ride.hidden = planning;
    panel.hidden = !planning;
    document.title = planning ? "Weekly plan — Open Trainer" : title;
    open.setAttribute("aria-pressed", String(planning));
    if (planning) {
      refreshWeek();
      byId("week-title").focus({ preventScroll: true });
    }
    refreshRide();
    window.scrollTo(0, 0);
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
  function enter(): void {
    if (!available()) return;
    if (location.hash !== "#plan") history.pushState(null, "", "#plan");
    sync();
  }
  open.onclick = enter;
  byId("loaded-week").onclick = enter;
  byId("return-week").onclick = enter;
  byId("back-to-ride").onclick = () => {
    close();
    byId(byId("new-ride").hidden ? "step-name" : "summary-title").focus({ preventScroll: true });
  };
  for (const id of ["dashboard-view", "arcade-view", "history-link"])
    byId(id).addEventListener("click", close, true);
  window.addEventListener("hashchange", sync);
  sync();
  return close;
}
