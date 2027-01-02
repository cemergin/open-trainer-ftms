import type { TrainerCapabilities, ValueRange } from "./services";
import { EASY_WATTS } from "./erg-transition";
import { findRoute, routeGrade } from "./routes";
export type RideControlMode = "erg" | "resistance" | "terrain";
export interface RideOptions {
  controlMode?: RideControlMode;
  routeId?: string;
  resistance?: number;
  ftpAtStart?: number | null;
  plannedSlot?: string;
}
export function usablePowerRange(range?: ValueRange): boolean {
  if (!range) return true;
  const step = Math.max(1, range.increment);
  const first = range.minimum + Math.ceil(Math.max(0, -range.minimum) / step) * step;
  // Refuse ERG if the minimum would override the resume and easing limit.
  return first <= Math.min(range.maximum, EASY_WATTS);
}
export function supportsMode(
  capabilities: TrainerCapabilities | null | undefined,
  mode: RideControlMode,
): boolean {
  if (!capabilities) return false;
  return mode === "erg"
    ? capabilities.supportsPowerTarget && usablePowerRange(capabilities.powerRange)
    : mode === "resistance"
      ? capabilities.supportsResistanceTarget &&
        resistanceBounds(capabilities.resistanceRange) !== null
      : capabilities.supportsSimulation;
}
// Only request levels on the trainer's grid within the app's 0–100 range.
function resistanceBounds(range?: ValueRange): ValueRange | null {
  const origin = range?.minimum ?? 0;
  const increment = Math.max(0.1, range?.increment ?? 1);
  const ceiling = Math.min(100, range?.maximum ?? 100);
  const first = Math.max(0, Math.ceil(-origin / increment - 1e-8));
  const last = Math.floor((ceiling - origin) / increment + 1e-8);
  if (!(first <= last) || !Number.isFinite(increment)) return null;
  return { minimum: origin + first * increment, maximum: origin + last * increment, increment };
}
export function resistanceTarget(value: number, range?: ValueRange): number {
  const bounds = resistanceBounds(range);
  if (!bounds || !Number.isFinite(value)) throw new Error("No supported resistance level.");
  const { minimum, maximum, increment } = bounds;
  const step = Math.max(0, Math.round((value - minimum) / increment));
  return Number(Math.min(maximum, minimum + step * increment).toFixed(2));
}
export function terrainTarget(
  routeId: string | undefined,
  distanceKm: number,
  adjustment: number,
): number {
  return (
    Math.round(
      Math.max(-5, Math.min(8, routeGrade(findRoute(routeId), distanceKm) + adjustment)) * 10,
    ) / 10
  );
}
