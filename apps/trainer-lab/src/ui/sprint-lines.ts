import type { Paint } from "./road";

// Pairs of brush strokes fan out over the road from the chase perspective.
// Distance sets their phase. Speed stretches each stroke without changing
// its position, so cadence changes don't make the trail jump.
export function sprintLines(
  p: Paint,
  x: number,
  y: number,
  meters: number,
  speedKph: number,
): void {
  const pace = Math.min(1, Math.max(0, speedKph / 38));
  if (!pace) return;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const t = (meters / 6 + 0.27 * i + 0.08 * side + 1) % 1;
      const fade = 4 * t * (1 - t);
      const depth = 0.36 + 0.93 * t * t;
      const spread = 82 + 43 * i;
      const length = pace * fade * (0.17 + depth * 0.32);
      const rows = Math.ceil(length * 80);
      const alpha = Math.round(192 * pace * fade)
        .toString(16)
        .padStart(2, "0");
      const color = (i % 2 ? "#c3fbff" : "#fff4bc") + alpha;
      for (let row = 0; row < rows; row++) {
        const u = row / rows;
        const z = depth + length * u;
        const px = x + side * spread * z;
        const py = y - 79 + z * 80;
        const width = 1 + spread / 80 + 2.5 * u * pace;
        p(px - width / 2, py, width, 1, color);
        if (i % 2 === 0 && u > 0.48) p(px + side * 5, py, 1.5, 1, color);
      }
    }
  }
}
