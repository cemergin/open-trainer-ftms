import { displaySettings, saveDisplay, type Layout } from "../services";
import { byId, text } from "./dom";
import "./dashboard.css";

export function mountDashboard(): void {
  const layout = byId("display-layout", HTMLSelectElement);
  const quick = byId("quick-layout", HTMLSelectElement);
  const chart = byId("display-chart", HTMLInputElement);
  const profile = byId("display-profile", HTMLInputElement);
  const settings = displaySettings();
  for (const select of [layout, quick]) {
    for (const [key, label] of Object.entries({
      balanced: "Balanced",
      digits: "Big digits",
      charts: "Chart focus",
    }))
      select.add(new Option(label, key));
    select.onchange = () => {
      settings.layout = select.value as Layout;
      if (settings.layout === "charts") chart.checked = true;
      apply(true);
    };
  }
  function apply(save: boolean): void {
    settings.chart = chart.checked;
    settings.profile = profile.checked;
    layout.value = quick.value = document.body.dataset.layout = settings.layout;
    document.body.classList.toggle("without-chart", !settings.chart);
    document.body.classList.toggle("without-profile", !settings.profile);
    text(
      "layout-note",
      save && !saveDisplay(settings)
        ? "Saved in this tab only."
        : "Applies to Dashboard during a ride.",
    );
  }
  profile.onchange = () => apply(true);
  chart.onchange = () => {
    if (!chart.checked && settings.layout === "charts") settings.layout = "balanced";
    apply(true);
  };
  profile.checked = settings.profile;
  chart.checked = settings.chart;
  apply(false);
}
