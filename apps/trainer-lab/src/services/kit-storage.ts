import { isPose } from "../rider-poses";
import { defaultKit, isRiderKit, type RiderKit } from "../rider-kit";

const key = "open-trainer:rider-kit:v1";

export function loadKit(): RiderKit {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (isRiderKit(value)) return value;
  } catch {
    // Storage can be blocked or contain an interrupted edit.
  }
  return { ...defaultKit };
}

export function saveKit(kit: RiderKit): boolean {
  if (!isRiderKit(kit)) return false;
  try {
    localStorage.setItem(key, JSON.stringify(kit));
    return true;
  } catch {
    return false;
  }
}

const pinsKey = "open-trainer:rider-pins:v1";
export function loadPins(): Set<number> {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(pinsKey) ?? "[]");
    return new Set(Array.isArray(data) ? data.filter(isPose) : []);
  } catch {
    return new Set();
  }
}
export function savePins(ids: Set<number>): boolean {
  try {
    localStorage.setItem(pinsKey, JSON.stringify([...ids]));
    return true;
  } catch {
    return false;
  }
}
