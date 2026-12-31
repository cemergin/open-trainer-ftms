import type { Paint, View } from "./road";
import { cameraDepth } from "./scene-scale";

// Anchor every chip and reflection to a fixed patch of pavement. Projecting
// whole patches avoids sparkle from re-seeding the texture on each scanline.
function fraction(seed: number): number {
  const value = Math.sin(seed * 43.157) * 8317;
  return value - Math.floor(value);
}

const patches = Array.from({ length: 191 }, (_, i) => ({
  offset: fraction(i + 17),
  spread: fraction(i + 252),
  width: 0.9 + fraction(i + 972) * 3,
}));

function drain(p: Paint, x: number, y: number, s: number): void {
  p(x - 8 * s, y, 16 * s, 6 * s, "#151430");
  p(x - 7 * s, y + 0.6 * s, 14 * s, 4.7 * s, "#514968");
  p(x - 8 * s, y, 16 * s, 0.5 * s, "#ffd6ce96");
  for (let i = -6; i <= 6; i += 2) p(x + i * s, y + s, 1.1 * s, 3.8 * s, "#181532");
  p(x - 6 * s, y + 2.7 * s, 13 * s, 0.64 * s, "#776481");
}

export function roadTexture(p: Paint, view: View): void {
  const wet = view.track.surface === "night";
  // Include pavement behind the tyre that is still visible on steep climbs.
  const first = Math.floor(view.row(216)[2] * 6);
  for (let i = first; i < first + 174; i++) {
    const patch = patches[((i % patches.length) + patches.length) % patches.length];
    if (!patch) continue;
    const [cx, y, depth] = view.project(i / 6 - view.meters, 0);
    if (y > 216) continue;
    const s = depth / cameraDepth;
    const side = i % 2 ? 1 : -1;
    const x = cx + side * s * (18 + patch.offset * 137);
    const width = s * patch.width;
    p(x, y, width, 0.68 * s, "#0c0c303d");
    p(x + width * 0.58, y + 0.68 * s, width * 0.62, 0.46 * s, "#ffe2d638");
    // Rough aggregate at the gutter and broken pools of reflected neon.
    const edge = cx + side * (163 - patch.spread * 19) * s;
    p(edge, y, width * 1.6, s, "#15112e48");
    if (wet) {
      const reflection = cx + side * (111 + 14 * Math.sin(i / 19) + 9 * patch.spread) * s;
      const tint = side === 1 ? view.track.trim : "#60deff";
      p(reflection - width * 3, y, width * 6, 1.35 * s, tint + "19");
      p(reflection, y, width * 1.7, 0.65 * s, tint + "57");
    }
    if (i % 72 === 0) {
      for (const sign of [-1, 1]) drain(p, cx + sign * 163 * s, y, s);
    }
  }
}
