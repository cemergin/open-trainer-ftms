import { bike, projectRider } from "./rider-geometry";
import type { Paint, View } from "./road";

// Use the illustrated wheelbase for both tyre contacts. Rotate the bike
// around that line so the front contact doesn't slide when the rider leans.
const [frontX, frontY] = projectRider([bike.wheelbase, 0]);
export const wheelSpan = { x: frontX / 2, rise: (62 - frontY) / 2 };
const circumference = (2 * Math.PI * bike.radius) / 1000;
export function wheelRotation(meters: number): number {
  return ((meters % circumference) * 2 * Math.PI) / circumference;
}

export function cornerLean(view: View, ahead: number, speedKph: number): number {
  // Use the road centreline, independent of the rider's lane and camera pan.
  const arc = view.bend * (9 / 27) ** 2 * (18 / (18 + Math.max(0, ahead))) ** 2;
  const speed = Math.min(1, Math.max(0, speedKph) / 32);
  return Math.max(-0.115, Math.min(0.115, arc * 0.008 * speed * speed));
}

export function tyreContacts(p: Paint, x: number, y: number, size: number, wet: boolean): void {
  const fx = x + wheelSpan.x * size;
  const fy = y - wheelSpan.rise * size;
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const radius = (0.72 + Math.sin(Math.PI * t) * 3.85) * size;
    const center = x + (fx - x) * t;
    p(center - radius, y + (fy - y) * t - 0.26 * size, 2 * radius, 0.34 * size, "#100d2b62");
  }
  p(x - 1.33 * size, y - 0.28 * size, 2.66 * size, 0.62 * size, "#09091ed9");
  p(fx - size, fy - 0.26 * size, 2 * size, 0.52 * size, "#09091ec9");
  if (!wet) return;
  // The rear reflector appears in slivers in the wet asphalt.
  for (let i = 0; i < 5; i++) {
    const w = (1.3 - 0.17 * i) * size;
    p(
      x + (0.8 + 0.25 * Math.sin(i * 8)) * size - w / 2,
      y + (0.48 + i * 0.43) * size,
      w,
      0.24 * size,
      i % 2 ? "#ff588761" : "#ff485044",
    );
  }
}
