import { laneMark, surfaceFinish } from "./road-finish";
import { lightPosition } from "./skyline";
import { sideWall } from "./track-geometry";
import { atmospheric } from "./aerial-perspective";
import { chaseCamera } from "./chase-camera";
import { roadTexture } from "./road-texture";
import { cameraDepth, sceneWidth, skyMargin, skyWidth, type RoadProp } from "./scene-scale";
import { vergeAccents, vergeRow } from "./road-verge";
import type { City } from "./circuit-map";
import { westProp } from "./roadside-west";
import { eastProp } from "./roadside-east";

export type Paint = (x: number, y: number, width: number, height: number, color: string) => void;
type Surface = "coast" | "canal" | "night" | "stone" | "park" | "desert";
type Prop = typeof westProp;

function route(
  surface: Surface,
  road: string,
  shoulder: string,
  verge: string,
  trim: string,
  rise: number,
  bend: number,
  props: Prop,
): Road {
  const tint = surface === "night" ? trim : "#ffbc99";
  return {
    surface,
    road,
    shoulder,
    verge,
    trim,
    rise,
    bend,
    props,
    curbGlow: tint + "17",
    curbLight: tint + "16",
  };
}
interface Road {
  surface: Surface;
  road: string;
  shoulder: string;
  verge: string;
  trim: string;
  curbGlow: string;
  curbLight: string;
  rise: number;
  bend: number;
  props: Prop;
}

// Rise and bend are screen-space dimensions. This module has no control channel.
export const roads = {
  Miami: route("coast", "#403459", "#f4938b", "#ffd0a0", "#ff669f", 8, 105, westProp),
  Tokyo: route("night", "#29254f", "#292060", "#543589", "#ff4d9c", 12, 118, westProp),
  Istanbul: route("canal", "#493353", "#2e4780", "#945488", "#ffd07d", 29, 147, westProp),
  "New York": route("night", "#222c4a", "#182b5c", "#375484", "#ffbc51", 9, 72, westProp),
  "Los Angeles": route("coast", "#45325b", "#d87779", "#ffaa84", "#71edf5", 24, 122, westProp),
  Amsterdam: route("canal", "#783e52", "#154a63", "#306887", "#ffb970", 4, 97, westProp),
  Athens: route("stone", "#695578", "#a8798c", "#efa77d", "#8de5ff", 30, 135, westProp),
  Bangkok: route("night", "#42244f", "#56265a", "#993678", "#ffc957", 10, 145, westProp),
  Paris: route("stone", "#544465", "#814762", "#b57686", "#ff9fb9", 14, 102, westProp),
  London: route("stone", "#303753", "#25335a", "#484873", "#ff526f", 16, 112, eastProp),
  "Hong Kong": route("night", "#142c49", "#112d50", "#18547c", "#67fff6", 32, 151, eastProp),
  Shanghai: route("night", "#34224e", "#301754", "#673479", "#ff759c", 12, 126, eastProp),
  Moscow: route("stone", "#45426a", "#59608c", "#acb8dc", "#ff6f80", 16, 76, eastProp),
  Sydney: route("coast", "#38415d", "#e89f87", "#ffda99", "#6ef0fa", 27, 132, eastProp),
  Rio: route("coast", "#343659", "#d8876d", "#ffcf85", "#99fa89", 34, 158, eastProp),
  Singapore: route("park", "#223655", "#155052", "#367968", "#47f6cd", 10, 128, eastProp),
  "San Francisco": route("canal", "#454365", "#37567e", "#6387a1", "#ff715e", 40, 120, eastProp),
  Cairo: route("desert", "#794656", "#c36b54", "#efa363", "#ffd584", 19, 137, eastProp),
} as const satisfies Record<City, Road>;

const horizon = 97;
// A short lens exaggerates the difference between near and far objects.
// Keep the player scale at s = 1 and use this same lens in the inverse.
const lens = 9.5;
export function projection(city: City, meters: number, still = false): View {
  const track = roads[city];
  const curve = meters / (50 - track.bend / 10);
  const bend = Math.sin(curve + 0.6) * track.bend;
  const camera = chaseCamera(meters, bend, still);
  const hill = Math.sin(meters / 32 + 0.9) * track.rise;
  const lightX = (lightPosition(city) * skyWidth) / sceneWidth - skyMargin + camera.skyline;
  function center(ahead: number): number {
    return 240 - camera.lateral * (lens / (ahead + lens)) + bend * (ahead / (ahead + 18)) ** 2;
  }
  function project(ahead: number, lane: number): [number, number, number] {
    const s = lens / (lens + ahead);
    const y = horizon + 100 * s + hill * s * (1 - s);
    return [center(ahead) + lane * s * 119, y, cameraDepth * s];
  }
  // Invert the same hill curve used by riders and scenery. The rationalized
  // form also handles a perfectly flat road without a divide-by-zero.
  function row(y: number): [number, number, number] {
    const height = y - horizon;
    const s = (2 * height) / (100 + hill + Math.sqrt((100 + hill) ** 2 - 4 * hill * height));
    const ahead = lens / s - lens;
    return [center(ahead), s, meters + ahead];
  }
  return { project, row, track, meters, camera, bend, lightX };
}
export interface View {
  bend: number;
  lightX: number;
  camera: ReturnType<typeof chaseCamera>;
  project: (ahead: number, lane: number) => [number, number, number];
  row: (y: number) => [number, number, number];
  track: Road;
  meters: number;
}

function pavement(
  p: Paint,
  view: View,
  c: number,
  y: number,
  h: number,
  s: number,
  d: number,
): void {
  const t = view.track;
  const band = Math.floor(d / 3);
  const light = "#fff0cf";
  p(c - h - 19 * s, y, 2 * h + 38 * s, 0.5, "#191939");
  p(c - h - 9 * s, y, 2 * h + 18 * s, 0.5, band % 2 ? t.trim : light);
  p(c - h, y, 2 * h, 0.5, t.road);
  if (s < 0.27) p(c - h, y, 2 * h, 0.5, "#fcdcea21");
  surfaceFinish(p, view, c, y, s, d);
  if (t.surface === "stone" || t.surface === "canal") {
    const joint = Math.floor(d * 2);
    if (d * 2 - joint < 0.09) p(c - h, y, 2 * h, 0.5, "#100d272e");
    for (let k = -5; k < 5; k++)
      p(c + ((k + (joint % 2 ? 0.75 : 0.25)) * h) / 5, y, s, 0.5, "#0d112525");
  }
  for (const side of [-1, 1]) {
    const edge = c + side * h;
    // A bevel along the painted curb, a dark gutter, and two bands of
    // reflected colour that fade towards the racing line.
    p(edge + (side * 5.5 - 1.5) * s, y, 3 * s, 0.5, "#491c4e63");
    p(edge - (side + 1) * s, y, 2 * s, 0.5, "#151434bc");
    p(edge - side * 5 * s, y, 1.5 * s, 0.5, "#f6dafea4");
    p(c + (side * 0.79 - 0.06) * h, y, 0.12 * h, 0.5, "#130c291a");
    p(edge - (side === 1 ? 33 : -6) * s, y, 27 * s, 0.5, t.curbGlow);
    p(edge - (side === 1 ? 17 : -6) * s, y, 11 * s, 0.5, t.curbLight);
    if (t.surface === "night") {
      p(edge - side * 12 * s, y, s * 2, 0.5, t.trim);
      if (band % 3) p(c + side * h * 0.6, y, 3 * s, 0.5, t.trim + "44");
    }
    if (band % 3 === 0) laneMark(p, c + (side * h) / 3, y, s, d);
    if (band % 4 === 0) p(edge + side * 14 * s, y, 3 * s, 0.5, t.trim);
  }
}

export function drawRoad(p: Paint, view: View, time = 0): void {
  for (let y = horizon; y < 216; y += 0.5) {
    // Sample the center of each half-unit scanline.
    const [middle, scale, distance] = view.row(y + 0.25);
    vergeRow(p, view.track, y, middle, scale, distance, time);
    pavement(p, view, middle, y, scale * 182, scale, distance);
  }
  roadTexture(p, view);
}

// Project a tapered ground shadow away from the curb. Its length depends
// on the object height, independently of the width of the drawn crown.
function groundShadow(
  p: Paint,
  item: RoadProp,
  x: number,
  y: number,
  side: number,
  depth: number,
): void {
  const half = Math.min(item.width / 2, 32) * depth;
  const length = Math.min(9, item.height * 0.038) * depth;
  for (let j = 0; j < 8; j++) {
    const width = half * (1 - 0.048 * j);
    p(
      x - width + side * j * length * 0.4,
      y + (j * length) / 8,
      width * 2,
      length / 8,
      "#18133740",
    );
  }
  p(x - half * 0.6, y - 0.5 * depth, 1.2 * half, 1.7 * depth, "#14133399");
}

export function roadside(p: Paint, view: View, city: City, time = 0): void {
  const spacing = 18;
  const first = Math.floor(view.meters / spacing);
  for (let i = 5; i >= -1; i--) {
    const index = first + i;
    const station = index * spacing;
    for (const side of [-1, 1]) {
      const item = view.track.props(city, index, side);
      const ahead = station + spacing * 0.5 + side * 1.4 - view.meters;
      if (!item || ahead < -3.6 - (item.wall?.depth ?? 0)) continue;
      const [center, y, size] = view.project(ahead, 0);
      const depth = size / cameraDepth;
      const half = (item.width * depth) / 2;
      const x = center + side * (211 * depth + half);
      if (!item.wall && (x + half < 0 || x - half > 480)) continue;
      const unit = item.unit * depth;
      const paint = atmospheric(p, ahead);
      const sprite: Paint = (u, v, w, h, color) =>
        paint(x + u * unit, y + v * unit, w * unit, h * unit, color);
      groundShadow(p, item, x, y, side, depth);
      sideWall(paint, view, item, side, ahead);
      item.draw(sprite, time + index * 2 + side);
    }
    vergeAccents(p, view, station, time);
  }
}
