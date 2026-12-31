import type { Paint } from "./road";

// Blend only opaque pigment, preserving transparent highlights and shadows.
// The five paint ramps are shared across frames, cities and sprite instances.
function haze(mix: number): (color: string) => string {
  const cache = new Map<string, string>();
  return (color) => {
    if (color.length !== 7) return color;
    const hit = cache.get(color);
    if (hit) return hit;
    const rgb = Number.parseInt(color.slice(1), 16);
    const channel = (v: number, target: number): number =>
      Math.round((v & 255) * (1 - mix) + target * mix);
    const result =
      (channel(rgb >> 16, 208) << 16) | (channel(rgb >> 8, 158) << 8) | channel(rgb, 204);
    const tint = "#" + result.toString(16).padStart(6, "0");
    cache.set(color, tint);
    return tint;
  };
}
const ramps = [0.08, 0.15, 0.23, 0.32, 0.43].map(haze);
export function atmospheric(p: Paint, ahead: number): Paint {
  const tint = ramps[Math.min(4, Math.floor((ahead - 12) / 10))];
  if (!tint) return p;
  return (x, y, w, h, c) => p(x, y, w, h, tint(c));
}
