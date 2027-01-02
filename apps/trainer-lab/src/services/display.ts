export type Layout = "balanced" | "digits" | "charts";
interface Display {
  layout: Layout;
  profile: boolean;
  chart: boolean;
}
const key = "open-trainer:display:v1";
export function displaySettings(): Display {
  const defaults: Display = { layout: "balanced", profile: true, chart: true };
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!parsed || typeof parsed !== "object") return defaults;
    const { layout, profile, chart } = parsed as Partial<Display>;
    return {
      layout: layout === "digits" || layout === "charts" ? layout : "balanced",
      profile: profile !== false,
      chart: chart !== false,
    };
  } catch {
    return defaults;
  }
}
export function saveDisplay(value: Display): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
