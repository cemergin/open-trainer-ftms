import type { Paint, View } from "./road";

// A fixed strip of coarse asphalt. Every sample is indexed by metres,
// with fewer visible stones at distance to keep the horizon quiet.
const grain = Array.from({ length: 257 }, (_, i) => ({
  x: Math.sin(i * 162.47) * 0.97,
  fleck: Math.cos(i * 132.31),
  span: 0.9 + ((i * 73) % 19) / 7,
}));

export function surfaceFinish(
  p: Paint,
  view: View,
  x: number,
  y: number,
  s: number,
  d: number,
): void {
  if (s < 0.23) return;
  const wet = view.track.surface === "night";
  const sample = Math.floor(d * 12);
  const stone = grain[((sample % 257) + 257) % 257];
  if (!stone) return;
  // A broken, tapering path of light from the sun or moon. The shoulders
  // stay darker than the worn aggregate in the middle of each lane.
  const glint = Math.max(-114, Math.min(114, view.lightX - x)) * s;
  const span = (28 + stone.fleck * 9) * s;
  const center = x + glint + stone.x * span * 0.55;
  p(center - span, y, span * 2, 0.5, wet ? "#c1ceff0c" : "#ffd6ab0b");
  p(center - span * 0.42, y, span * 0.84, 0.5, wet ? "#acbefe0f" : "#ffdcc40c");
  const n = s > 0.55 ? 6 : 2;
  for (let k = 0; k < n; k++) {
    const part = grain[(((sample + 37 * k) % 257) + 257) % 257];
    if (!part) continue;
    const u = x + part.x * 162 * s;
    p(u, y, part.span * s, 0.5, part.fleck > 0 ? "#ffe2d21d" : "#09092329");
  }
  for (const side of [-1, 1]) {
    const track = x + side * (91 + Math.sin(d * 0.27) * 2.5) * s;
    p(track - 13 * s, y, 26 * s, 0.5, "#0b092311");
    p(track - 6 * s, y, 12 * s, 0.5, "#100f2610");
  }
}

export function laneMark(p: Paint, x: number, y: number, s: number, d: number): void {
  const wear = grain[((Math.floor(d * 9) % 257) + 257) % 257];
  if (!wear) return;
  const w = (4.75 + wear.x * 0.42) * s;
  p(x - w * 0.5, y, w, 0.5, "#1a173165");
  p(x - w * 0.4, y, w * 0.86, 0.5, "#ffefdbb0");
  p(x - w * 0.31, y, w * 0.29, 0.5, "#fff5d685");
  if (wear.fleck > 0.64) p(x + wear.x * s, y, 1.14 * s, 0.5, "#31254275");
}
