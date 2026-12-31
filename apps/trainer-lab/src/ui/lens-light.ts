import { riderShade } from "./course-light";
import type { Paint, View } from "./road";
import { sceneWidth, cameraDepth, unitsPerMetre } from "./scene-scale";

// Shallow depth without blurring the pixel grid. Cool the edges, lift the
// distant road and let the key light skim the pavement below the skyline.
// Applied before the rider layer to leave the kit and pickups in focus.
export function roadLight(ctx: CanvasRenderingContext2D, view: View): void {
  const night = view.track.surface === "night";
  const wash = ctx.createLinearGradient(0, 97, 0, 216);
  wash.addColorStop(0, "#e7aaff00");
  wash.addColorStop(0.08, night ? "#a99cf272" : "#ffcb987d");
  wash.addColorStop(0.24, night ? "#977dea25" : "#ffb6992f");
  wash.addColorStop(0.58, "#b964a000");
  wash.addColorStop(1, "#0d0a2c4a");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 97, sceneWidth, 119);
  const glow = ctx.createRadialGradient(view.lightX, 122, 0, view.lightX, 122, 91);
  glow.addColorStop(0, night ? "#92deff48" : "#ffde935e");
  glow.addColorStop(0.52, night ? "#767dff1b" : "#ff977021");
  glow.addColorStop(1, "#ff789100");
  ctx.fillStyle = glow;
  // Fade into the waterline without putting a filter on the skyline.
  for (let y = 97; y < 109; y++) {
    ctx.globalAlpha = (y - 97) / 12;
    ctx.fillRect(0, y, sceneWidth, 1);
  }
  ctx.globalAlpha = 1;
  ctx.fillRect(0, 109, sceneWidth, 107);
}

export function edgeFalloff(ctx: CanvasRenderingContext2D): void {
  const edge = ctx.createLinearGradient(0, 0, sceneWidth, 0);
  edge.addColorStop(0, "#110d373e");
  edge.addColorStop(0.29, "#110d3700");
  edge.addColorStop(0.71, "#110d3700");
  edge.addColorStop(1, "#110d373e");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 97, sceneWidth, 119);
}

function shadeRamp(level: number): (color: string) => string {
  const cache = new Map<string, string>();
  return (color) => {
    if (color.length !== 7 || color === "#ff385e") return color;
    const hit = cache.get(color);
    if (hit) return hit;
    const rgb = Number.parseInt(color.slice(1), 16);
    const dim = (value: number, loss: number): number =>
      Math.round((value & 255) * (1 - loss * level));
    const result = (dim(rgb >> 16, 0.37) << 16) | (dim(rgb >> 8, 0.29) << 8) | dim(rgb, 0.1);
    const pigment = "#" + result.toString(16).padStart(6, "0");
    cache.set(color, pigment);
    return pigment;
  };
}
const shades = Array.from({ length: 12 }, (_, i) => shadeRamp((i + 1) / 12));

// Warm highlights in daylight and cool edges under city lights. Shadows
// retain blue skylight even when the direct light is fully blocked.
export function riderLight(p: Paint, view: View, ahead: number, lane: number): Paint {
  const [center, ground, s] = view.project(ahead, lane);
  const scale = (s * unitsPerMetre) / cameraDepth;
  const right = view.sun.lateral < 0;
  const rim = view.track.surface === "night" ? "#b3faff" : "#ffe19e";
  // Seven height samples let the shadow travel from shoes to helmet.
  const bands = Array.from({ length: 7 }, (_, i) => {
    const shade = riderShade(view, ahead, lane, (i + 0.5) / 4);
    return shades[Math.round(shade * shades.length) - 1];
  });
  return (x, y, w, h, c) => {
    const level = Math.min(6, Math.max(0, Math.floor((4 * (ground - y - h / 2)) / scale)));
    const tint = bands[level];
    const rightHalf = x + w / 2 > center + 3 * s;
    const lit = c === "#fffbe6" && rightHalf === right;
    p(x, y, w, h, tint ? tint(c) : lit ? rim : c);
  };
}
