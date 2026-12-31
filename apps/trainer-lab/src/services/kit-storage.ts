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
