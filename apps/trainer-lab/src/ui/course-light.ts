import type { Paint, View } from "./road";
import { unitsPerMetre, type RoadProp } from "./scene-scale";
import { gateDistance, beamHeight, beamDepth } from "./track-architecture";

// Parallel rays expressed as metres of ground displacement per metre of
// height. Keep one direction for the pack, the arch and both verges.
export function sunlight(lightX: number, night: boolean): { lateral: number; back: number } {
  const angle = Math.max(-1, Math.min(1, (240 - lightX) / 54));
  return { lateral: angle * (night ? 0.47 : 0.71), back: night ? 0.62 : 1.12 };
}

type Span = readonly [number, number];
const rows = 64;
const masks = new WeakMap<RoadProp, Span[][]>();

// Bake the sprite's opaque silhouette into runs in metres. One shared mask
// per design keeps overlaps from stacking alpha. Ignore twinkles and wind.
function silhouette(item: RoadProp): Span[][] {
  const cached = masks.get(item);
  if (cached) return cached;
  const pixels = Array.from({ length: rows }, () => new Uint8Array(rows));
  const sx = (item.unit * rows) / item.width;
  const sy = (item.unit * rows) / item.height;
  item.draw((x, y, w, h, c) => {
    if (c.length > 7) return;
    const left = Math.max(0, Math.round(rows / 2 + x * sx));
    const right = Math.round(rows / 2 + (x + w) * sx);
    for (let i = Math.max(0, Math.round(-(y + h) * sy)); i < Math.round(-y * sy); i++)
      pixels[i]?.fill(1, left, right);
  }, 0);
  const mask = pixels.map((row) => runs(row, item.width / unitsPerMetre));
  masks.set(item, mask);
  return mask;
}

function runs(row: Uint8Array, width: number): Span[] {
  const spans: Span[] = [];
  let start = 0;
  for (let i = 0; i <= rows; i++) {
    if (row[i]) continue;
    if (i > start) spans.push([(start / rows - 0.5) * width, (i / rows - 0.5) * width]);
    start = i + 1;
  }
  return spans;
}

interface Caster {
  ahead: number;
  offset: number;
  height: number;
  mask: Span[][];
}

export function caster(item: RoadProp, ahead: number, offset: number): Caster {
  return {
    ahead,
    offset: offset / unitsPerMetre,
    height: item.height / unitsPerMetre,
    mask: silhouette(item),
  };
}

function crossSection(view: View, item: Caster, ahead: number): Span[] | undefined {
  const height = (item.ahead - ahead) / view.sun.back;
  return item.mask[Math.floor((height / item.height) * rows)];
}

// Sample on the same half-pixel rows as the asphalt, including the shadow
// cast by an object just outside the camera's field of view.
export function castShadow(p: Paint, view: View, item: Caster): void {
  const reach = item.height * view.sun.back;
  const [, top] = view.project(item.ahead, 0);
  const [, bottom] = view.project(Math.max(-4.5, item.ahead - reach), 0);
  const tint = view.track.surface === "night" ? "#090b342e" : "#20133850";
  for (let y = Math.floor(top * 2) / 2; y < Math.min(216, bottom); y += 0.5) {
    const [cx, s, d] = view.row(y + 0.25);
    const ahead = d - view.meters;
    const spans = crossSection(view, item, ahead);
    if (!spans) continue;
    const scale = s * unitsPerMetre;
    const shift = item.offset + (view.sun.lateral * (item.ahead - ahead)) / view.sun.back;
    for (const [left, right] of spans)
      p(cx + (shift + left) * scale, y, (right - left) * scale, 0.5, tint);
  }
}

// Trace from the rider's torso back towards the light. Sample across the
// shoulders to soften the step into shade, keeping the race number legible.
export function riderShade(view: View, ahead: number, lane: number, height = 1.12): number {
  const torso = ahead + 0.43 - height * view.sun.back;
  const gate = gateDistance(view.meters) - beamHeight * view.sun.back;
  const covered = Math.min(torso - gate, gate + beamDepth - torso);

  const x = (lane * 119 + 9) / unitsPerMetre + view.sun.lateral * height;
  const inside = 3.5 - Math.abs(x - view.sun.lateral * beamHeight);
  let shade = Math.max(0, Math.min(1, 0.5 + Math.min(covered, inside) * 1.45));
  for (const item of view.casters) {
    const spans = crossSection(view, item, torso);
    if (!spans) continue;
    const u = x - item.offset - (view.sun.lateral * (item.ahead - torso)) / view.sun.back;
    for (const [left, right] of spans) {
      const overlap = Math.min(right, u + 0.26) - Math.max(left, u - 0.26);
      shade = Math.max(shade, Math.min(1, overlap / 0.52));
    }
  }
  return shade;
}
