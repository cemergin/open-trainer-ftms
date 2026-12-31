import type { Paint } from "./road";

// Project a low ellipse around the wheelbase. Draw it before the player
// so the tyres, pedals and contact shadow always sit in front of the light.
export function riderHalo(p: Paint, x: number, y: number, size: number, time: number): void {
  const cx = x + 2.85 * size,
    cy = y - 1.1 * size;
  const pulse = 0.5 + 0.5 * Math.sin(2.6 * time);
  const radius = 11.85;
  const depth = 4.24;
  const step = 0.25;
  for (let row = -21; row <= 21; row++) {
    const v = row * step;
    const extent = (r: number): number => radius * Math.sqrt(Math.max(0, r * r - (v / depth) ** 2));
    const line = (left: number, right: number, color: string): void => {
      if (right > left)
        p(cx + left * size, cy + (v - step / 2) * size, (right - left) * size, step * size, color);
    };
    const band = (outer: number, inner: number, color: string): void => {
      const a = extent(outer),
        b = extent(inner);
      line(-a, -b, color);
      line(b, a, color);
    };
    const reach = extent(1.21 + 0.035 * pulse);
    line(-reach, reach, "#c9ff541b");
    band(1.13 + 0.065 * pulse, 0.78, "#c1fc582b");
    band(1.064, 0.884, "#162416a6");
    band(1.025, 0.922, "#d6fa54");
    band(1, 0.959, "#ffffca");
  }
}
