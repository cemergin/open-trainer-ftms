import { cameraDepth, unitsPerMetre, type RoadProp } from "./scene-scale";
import type { Paint, View } from "./road";

// A vertical slice of the course at a fixed distance. Heights and offsets
// here are metres. The same projection anchors the terrain, kit and wheels.
export interface Slice {
  center: number;
  ground: number;
  scale: number;
}
export function slice(view: View, ahead: number): Slice {
  const [center, ground, depth] = view.project(ahead, 0);
  return { center, ground, scale: (depth * unitsPerMetre) / cameraDepth };
}

// Rasterize a sloping face in narrow columns. Interpolate projected edges,
// so parallel lines in world space converge and the pixels stay crisp.
export function panel(
  p: Paint,
  near: Slice,
  far: Slice,
  offset: number,
  bottom: number,
  top: number,
  color: string,
): void {
  const x1 = near.center + offset * near.scale;
  const x2 = far.center + offset * far.scale;
  const count = Math.ceil(Math.abs(x2 - x1) * 1.5);
  if (!count || Math.max(x1, x2) < 0 || Math.min(x1, x2) > 480) return;
  const step = (x2 - x1) / count;
  const start = Math.max(0, Math.floor(((step > 0 ? 0 : 480) - x1) / step));
  const end = Math.min(count, Math.ceil(((step > 0 ? 480 : 0) - x1) / step));
  for (let i = start; i < end; i++) {
    const t = (i + 0.5) / count;
    const scale = near.scale + (far.scale - near.scale) * t;
    const y = near.ground + (far.ground - near.ground) * t;
    p(
      x1 + step * i + Math.min(0, step),
      y - top * scale,
      Math.abs(step),
      (top - bottom) * scale,
      color,
    );
  }
}

export function face(
  p: Paint,
  plane: Slice,
  x: number,
  base: number,
  width: number,
  height: number,
  color: string,
): void {
  p(
    plane.center + x * plane.scale,
    plane.ground - (base + height) * plane.scale,
    width * plane.scale,
    height * plane.scale,
    color,
  );
}

// Show the inside face as the camera passes a kiosk or projecting sign.
// The second plane recedes along the road independently of the front art.
export function sideWall(p: Paint, view: View, item: RoadProp, side: number, ahead: number): void {
  const wall = item.wall;
  if (!wall || ahead > 34) return;
  const near = slice(view, ahead);
  const far = slice(view, ahead + wall.depth);
  const u = item.unit / unitsPerMetre;
  const x = side * (211 / unitsPerMetre + wall.inset * u);
  const base = wall.base * u;
  const top = wall.top * u;
  panel(p, near, far, x, base, top, wall.shade);
  panel(p, near, far, x, top - 0.054, top, wall.trim);
  panel(p, near, far, x, base, base + 0.055, "#191536");
  if (ahead > 20) return;
  const mid = base + (top - base) * 0.42;
  panel(p, near, far, x, mid, top - 0.11, "#13122fa1");
  panel(p, near, far, x, mid, mid + 0.042, wall.trim);
  for (let i = 1; i <= 3; i++) {
    const plane = slice(view, ahead + (wall.depth * i) / 3);
    face(p, plane, x - 0.015, base, 0.03, top - base, wall.trim);
  }
}
