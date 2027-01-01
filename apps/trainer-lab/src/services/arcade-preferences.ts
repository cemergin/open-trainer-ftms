const key = "open-trainer:street-satire:v1";

export function loadStreetSatire(): boolean {
  try {
    return localStorage.getItem(key) === "on";
  } catch {
    return false;
  }
}

export function saveStreetSatire(enabled: boolean): boolean {
  try {
    localStorage.setItem(key, enabled ? "on" : "off");
    return true;
  } catch {
    return false;
  }
}
