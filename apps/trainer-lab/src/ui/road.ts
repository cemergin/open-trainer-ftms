import type { City } from "./circuit-map";
import { drawWestProp } from "./roadside-west";
import { drawEastProp } from "./roadside-east";

export type Paint = (x: number, y: number, width: number, height: number, color: string) => void;
type Surface = "coast" | "canal" | "night" | "stone" | "park" | "desert";
type Prop = typeof drawWestProp;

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
  return { surface, road, shoulder, verge, trim, rise, bend, props };
}
interface Road {
  surface: Surface;
  road: string;
  shoulder: string;
  verge: string;
  trim: string;
  rise: number;
  bend: number;
  props: Prop;
}

// Rise and bend are screen-space dimensions. This module has no control channel.
export const roads = {
  Miami: route("coast", "#403459", "#f4938b", "#ffd0a0", "#ff669f", 8, 105, drawWestProp),
  Tokyo: route("night", "#29254f", "#292060", "#543589", "#ff4d9c", 12, 118, drawWestProp),
  Istanbul: route("canal", "#493353", "#2e4780", "#945488", "#ffd07d", 29, 147, drawWestProp),
  "New York": route("night", "#222c4a", "#182b5c", "#375484", "#ffbc51", 9, 72, drawWestProp),
  "Los Angeles": route("coast", "#45325b", "#d87779", "#ffaa84", "#71edf5", 24, 122, drawWestProp),
  Amsterdam: route("canal", "#783e52", "#154a63", "#306887", "#ffb970", 4, 97, drawWestProp),
  Athens: route("stone", "#695578", "#a8798c", "#efa77d", "#8de5ff", 30, 135, drawWestProp),
  Bangkok: route("night", "#42244f", "#56265a", "#993678", "#ffc957", 10, 145, drawWestProp),
  Paris: route("stone", "#544465", "#814762", "#b57686", "#ff9fb9", 14, 102, drawWestProp),
  London: route("stone", "#303753", "#25335a", "#484873", "#ff526f", 16, 112, drawEastProp),
  "Hong Kong": route("night", "#142c49", "#112d50", "#18547c", "#67fff6", 32, 151, drawEastProp),
  Shanghai: route("night", "#34224e", "#301754", "#673479", "#ff759c", 12, 126, drawEastProp),
  Moscow: route("stone", "#45426a", "#59608c", "#acb8dc", "#ff6f80", 16, 76, drawEastProp),
  Sydney: route("coast", "#38415d", "#e89f87", "#ffda99", "#6ef0fa", 27, 132, drawEastProp),
  Rio: route("coast", "#343659", "#d8876d", "#ffcf85", "#99fa89", 34, 158, drawEastProp),
  Singapore: route("park", "#223655", "#155052", "#367968", "#47f6cd", 10, 128, drawEastProp),
  "San Francisco": route(
    "canal",
    "#454365",
    "#37567e",
    "#6387a1",
    "#ff715e",
    40,
    120,
    drawEastProp,
  ),
  Cairo: route("desert", "#794656", "#c36b54", "#efa363", "#ffd584", 19, 137, drawEastProp),
} as const satisfies Record<City, Road>;

const horizon = 97;
export function projection(city: City, meters: number): View {
  const track = roads[city];
  const curve = meters / (50 - track.bend / 10);
  const bend = Math.sin(curve + 0.6) * track.bend;
  const hill = Math.sin(meters / 32 + 0.9) * track.rise;
  function center(ahead: number): number {
    return 240 + bend * (ahead / (ahead + 18)) ** 2;
  }
  function project(ahead: number, lane: number): [number, number, number] {
    const s = 12 / (12 + ahead);
    const y = horizon + 100 * s + hill * s * (1 - s);
    return [center(ahead) + lane * s * 119, y, 2.4 * s];
  }
  // Invert the same hill curve used by riders and scenery. The rationalized
  // form also handles a perfectly flat road without a divide-by-zero.
  function row(y: number): [number, number, number] {
    const height = y - horizon;
    const s = (2 * height) / (100 + hill + Math.sqrt((100 + hill) ** 2 - 4 * hill * height));
    const ahead = 12 / s - 12;
    return [center(ahead), s, meters + ahead];
  }
  return { project, row, track, meters };
}
export interface View {
  project: (ahead: number, lane: number) => [number, number, number];
  row: (y: number) => [number, number, number];
  track: Road;
  meters: number;
}

// Keep highlights broken up. Continuous high-contrast stripes strobe at speed.
function verge(p: Paint, t: Road, y: number, d: number, s: number): void {
  const coast = t.surface === "coast";
  const sand = coast || t.surface === "desert";
  const water = coast && y < 111;
  p(0, y, 480, 0.5, water ? "#469ac3" : t.shoulder);
  const wave = Math.sin(y * 2.7);
  if (water) {
    const shore = 109 + wave;
    if (y > shore) p(0, y, 480, 0.5, "#ffdec3");
  }
  if (s < 0.08) return;
  const seed = Math.floor(d * 1.6);
  const shimmer = (1 + Math.sin(seed * 83)) * 208;
  const hue = water ? "#ffdfb7" : t.verge;
  p(shimmer, y, 40 * s, 0.5, hue + "99");
  p(460 - shimmer, y, 24 * s, 0.5, hue + "88");
  if (sand && !water) {
    const drift = 80 + Math.sin(d / 8) * 55;
    p(0, y, drift, 0.5, hue + "5c");
    p(420 - drift / 2, y, 75 + drift / 2, 0.5, hue + "69");
  }
}

// Reflections on wet roads, raised canal paths and small pools of light.
function shoulder(p: Paint, t: Road, c: number, y: number, s: number, d: number): void {
  const wet = t.surface === "night" || t.surface === "canal";
  const offset = Math.sin(Math.floor(d * 3) * 17) * 7;
  for (const side of [-1, 1]) {
    const edge = c + s * side * 201;
    const light = t.trim;
    const outside = (from: number, w: number, ink: string): void =>
      p(edge + (side === 1 ? from : -from - w) * s, y, w * s, 0.5, ink);
    outside(0, 19, "#17122e45");
    outside(0, 2.5, "#ffeddb80");
    if (wet) {
      outside(19, 4, "#100e2b");
      outside(23, 1.5, "#ffdda68f");
      outside(30 + offset, 7, light + "5f");
      outside(46 - offset, 13, light + "31");
      outside(72 + offset * 2, 15, "#fff4ed18");
    }
  }
}

function pavement(p: Paint, t: Road, c: number, y: number, h: number, s: number, d: number): void {
  const band = Math.floor(d / 3);
  const light = "#fff0cf";
  p(c - h - 19 * s, y, 2 * h + 38 * s, 0.5, "#191939");
  p(c - h - 9 * s, y, 2 * h + 18 * s, 0.5, band % 2 ? t.trim : light);
  p(c - h, y, 2 * h, 0.5, t.road);
  if (s < 0.27) p(c - h, y, 2 * h, 0.5, "#fcdcea21");
  if (band % 2) p(c - h, y, 2 * h, 0.5, "#ffffff06");
  if (s > 0.18) {
    const grit = Math.floor(d * 6);
    const offset = Math.sin(grit * 117) * 0.92;
    p(c + h * offset, y, 3 * s, 0.5, "#ffeed527");
    p(c - h * offset, y, 4 * s, 0.5, "#100d2f2b");
  }
  if (t.surface === "stone" || t.surface === "canal") {
    const joint = Math.floor(d * 2);
    if (d * 2 - joint < 0.09) p(c - h, y, 2 * h, 0.5, "#100d272e");
    for (let k = -5; k < 5; k++)
      p(c + ((k + (joint % 2 ? 0.75 : 0.25)) * h) / 5, y, s, 0.5, "#0d112525");
  }
  for (const side of [-1, 1]) {
    const edge = c + side * h;
    p(edge - side * 5 * s, y, 1.5 * s, 0.5, "#f6dafea4");
    p(c + (side * 0.79 - 0.06) * h, y, 0.12 * h, 0.5, "#130c291a");
    if (t.surface === "night") {
      p(edge - side * 12 * s, y, s * 2, 0.5, t.trim);
      if (band % 3) p(c + side * h * 0.6, y, 3 * s, 0.5, t.trim + "44");
    }
    if (band % 3 === 0) p(c + (side * h) / 3, y, s * 3, 0.5, "#ffe8d5bd");
    if (band % 4 === 0) p(edge + side * 14 * s, y, 3 * s, 0.5, t.trim);
  }
}

export function drawRoad(p: Paint, view: View): void {
  for (let y = horizon; y < 216; y += 0.5) {
    // Sample the center of each half-unit scanline.
    const [middle, scale, distance] = view.row(y + 0.25);
    verge(p, view.track, y, distance, scale);
    if (scale > 0.12) shoulder(p, view.track, middle, y, scale, distance);
    pavement(p, view.track, middle, y, scale * 182, scale, distance);
  }
}

export function roadside(p: Paint, view: View, city: City): void {
  const spacing = 10;
  const first = Math.floor(view.meters / spacing);
  for (let i = 10; i >= -1; i--) {
    const index = first + i;
    const ahead = (index + 0.5) * spacing - view.meters;
    if (ahead < -2.5) continue;
    const [center, y, size] = view.project(ahead, 0);
    const s = size / 2.4;
    for (const side of [-1, 1]) {
      const x = center + side * 224 * s;
      if (x < -25 * s || x > 480 + 25 * s) continue;
      const sprite: Paint = (u, v, w, h, color) => p(x + u * s, y + v * s, w * s, h * s, color);
      // Anchor the props and break up the symmetry of paired shoulders.
      sprite(side < 0 ? -22 : -9, 1, 34, 1.5, "#18133745");
      sprite(-14, 0, 32, 3, "#18133766");
      sprite(-9, 0, 19, 1.5, "#141333a6");
      view.track.props(sprite, city, index, side);
    }
  }
}
