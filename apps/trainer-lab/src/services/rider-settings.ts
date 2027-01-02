const key = "open-trainer:ftp:v1";
export function validFtp(watts: number): boolean {
  return Number.isInteger(watts) && watts >= 25 && watts <= 600;
}
export function savedFtp(): number | undefined {
  try {
    const watts = Number(localStorage.getItem(key));
    return validFtp(watts) ? watts : undefined;
  } catch {
    return undefined;
  }
}
export function saveFtp(watts: number | undefined): boolean {
  try {
    if (watts === undefined) localStorage.removeItem(key);
    else if (validFtp(watts)) localStorage.setItem(key, String(watts));
    else return false;
    return true;
  } catch {
    return false;
  }
}
