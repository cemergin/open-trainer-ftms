import { rosette } from "./verge-plants";
import { cameraDepth, unitsPerMetre } from "./scene-scale";
import type { Paint, View } from "./road";

type Track = View["track"];
// A stroke starts at a distance outside the curb, in projected world units.
// Mirroring this local axis keeps artwork clear of the track around bends.
type Stripe = (start: number, width: number, color: string) => void;
type Border = (stripe: Stripe, track: Track, distance: number, time: number) => void;

const shore: Border = (stripe, track, d, t) => {
  const swell = Math.sin(d * 0.47 + t * 1.4);
  const tide = 100 + 24 * Math.sin(d * 0.22) + 9 * swell;
  const wash = tide + Math.sin(d * 1.7 + t) * 4;
  stripe(12 + swell * 5, tide - 12, track.verge);
  stripe(tide - 14, 18, "#ffebbb");
  stripe(wash - 5, 14, "#fff6d7");
  stripe(wash, 33, "#74e3d1");
  stripe(wash + 18, 42, "#33c4ca");
  stripe(wash + 19 + swell * 6, 4, "#c3ffeb");
  stripe(wash + 46 + swell * 14, 72, "#2399c1");
};

const dunes: Border = (stripe, track, d) => {
  const ridge = 68 + 36 * Math.sin(d / 4);
  stripe(13, ridge, track.verge);
  stripe(ridge + 13, 14, "#ffcd7e");
  stripe(ridge + 27, 47, "#b65559");
  stripe(150 + ridge, 106, "#ffca73");
};

const garden: Border = (stripe, track, d) => {
  const bed = 29 + 8 * Math.sin(d * 0.82);
  stripe(9, bed, track.verge);
  stripe(bed + 9, 31, "#21405a");
  stripe(bed + 40, 49, "#1f6464");
  stripe(bed + 89, 28, "#54a682");
};

const promenade: Border = (stripe, track, d, t) => {
  // Paving joints slide with the ground. Wet neon beyond them breathes slowly.
  const joint = Math.floor(d);
  stripe(8, 87, track.verge);
  stripe(41 + (joint % 2) * 15, 2, "#21173b60");
  stripe(93, 5, "#15142e");
  if (d - joint < 0.12) stripe(8, 87, "#19133150");
  if (track.surface === "stone") {
    stripe(103, 24, track.verge);
    stripe(130, 6, track.trim + "66");
    return;
  }
  const pool = 16 * Math.sin(d * 0.45 + t);
  stripe(110, 48 + pool, track.trim + "68");
  stripe(114 + pool / 2, 7, track.trim);
  stripe(194 - pool, 49, "#68ceff60");
};

const quay: Border = (stripe, track, d, t) => {
  stripe(12, 36, "#55456b");
  stripe(48, 4, "#ffcc96");
  stripe(52, 18, "#181636");
  stripe(70, 64, track.verge);
  stripe(104 + 8 * Math.sin(d + t), 11, track.trim + "66");
};

const boulevard: Border = (stripe, track, d) => {
  const slab = Math.floor(d * 1.5);
  stripe(9, 95, slab % 2 ? "#965e78" : "#9e657e");
  if (d * 1.5 - slab < 0.08) stripe(9, 95, "#522f53");
  stripe(40, 2, "#613355");
  stripe(87, 4, "#e4a080");
  stripe(94, 12, "#f7bc84");
  stripe(105, 17, "#402753");
  stripe(122, 67, track.verge);
  stripe(129, 46, "#297268");
  stripe(175, 12, "#1f4552");
  stripe(190, 6, "#fe925d");
  stripe(197, 90, "#543e63");
  if (slab % 5 < 2) stripe(284, 5, "#f6cdbd");
};

const borders = {
  boulevard,
  night: promenade,
  stone: promenade,
  coast: shore,
  canal: quay,
  desert: dunes,
  park: garden,
};

export function vergeRow(
  p: Paint,
  track: Track,
  y: number,
  center: number,
  scale: number,
  distance: number,
  time: number,
): void {
  const beach = track.surface === "coast";
  p(0, y, 480, 0.5, beach ? "#4183b5" : track.shoulder);
  if (scale < 0.035) return;
  for (const side of [-1, 1]) {
    const edge = center + side * 201 * scale;
    const span = (side > 0 ? 480 - edge : edge) / scale;
    if (span <= 0) continue;
    const stripe: Stripe = (from, width, color) => {
      if (from >= span) return;
      p(edge + (side === 1 ? from : -from - width) * scale, y, width * scale, 0.5, color);
    };
    const d = distance + side * 7;
    if (beach) stripe(0, 145, track.shoulder);
    borders[track.surface](stripe, track, d, time);
    stripe(0, 9, "#17122e55");
    stripe(0, 2, "#ffeddb80");
    if (track.surface === "boulevard") {
      const seed = Math.sin(Math.floor(d * 9) * 47);
      stripe(49 + seed * 36, 3, seed > 0.4 ? "#c990c9" : "#f6b79a");
      stripe(152 + seed * 18, 9, "#d18bea");
      if (seed > 0.25) {
        stripe(29 + seed * 52, 3, "#ec9fe6");
        stripe(21 + seed * 14, 4, "#9951bd");
      }
      continue;
    }
    // Short irregular flecks catch sunset or reflected signage.
    const ripple = Math.sin(Math.floor(d * 4) * 21 + Math.sin(time + d) * 0.4);
    stripe(32 + ripple * 18, 9, "#fff6d751");
    stripe(163 + ripple * 39, 43, "#fff6d791");
    stripe(306 - ripple * 105, 68, track.trim + "94");
    // Far shore fills the wide outer wedges when the road bends away.
    if (span > 390) {
      const glint = (span - 390) * (0.5 + 0.46 * Math.sin(Math.floor(y * 2) * 9 + time * 0.19));
      stripe(390 + glint, 14 / scale, beach ? "#89dadc" : track.verge);
      stripe(span - glint, 7 / scale, "#ffd69270");
    }
  }
}

const ink = "#171535";
function bollard(p: Paint, trim: string, pulse: number): void {
  p(-6, -2, 12, 3, ink);
  p(-4, -20, 8, 19, ink);
  p(-3, -18, 2, 14, "#595182");
  p(-4, -17, 8, 5, trim);
  p(-3, -17, 5, 2, "#fff8c9");
  p(-3, -20, 6, 1, "#9699bf");
  p(-2, -6, 4, 1, trim);
  p(-6, -16, 12, 0.7, trim + "88");
  // Chamfered cap, brushed steel, recessed lens and bolted foot.
  p(-3, -20.5, 6, 0.86, "#ddd1e3");
  p(-2, -19.6, 4, 0.8, "#514c79");
  p(2.2, -18.5, 0.85, 16, "#2420406b");
  p(-3.2, -12, 6.4, 0.7, trim + "70");
  p(-2.8, -11, 0.58, 6.5, "#c8c1ef");
  for (let i = 0; i < 3; i++) p(-0.6, -10 + 1.21 * i, 2.4, 0.52, "#474360");
  p(-5, -2.5, 10, 0.8, "#676597");
  for (const x of [-4.6, 3.4]) p(x, -1.6, 1.1, 0.7, "#f2dae0");
  p(-3, 1, 6, 4 + pulse, trim + "77");
  p(-6, 6 + pulse, 12, 1.5, trim + "88");
}

// Smaller accents alternate with the city landmarks. Nothing is random per
// frame, so the same patch of scenery remains identifiable while passing it.
export function vergeAccents(p: Paint, view: View, postDistance: number, time: number): void {
  const track = view.track;
  for (const side of [-1, 1]) {
    const ahead = postDistance + side * 1.6 - view.meters;
    if (ahead < -2 || ahead > 64) continue;
    const [center, y, size] = view.project(ahead, 0);
    const depth = size / cameraDepth;
    const s = (depth * unitsPerMetre * 0.76) / 20;
    const x = center + side * (246 + Math.sin(postDistance) * 5) * depth;
    if (x < -17 * s || x > 480 + 17 * s) continue;
    const sprite: Paint = (u, v, w, h, c) => p(x + u * s, y + v * s, w * s, h * s, c);
    const pulse = Math.sin(time * 1.9 + postDistance + side);
    if (track.surface === "night" || track.surface === "canal") {
      bollard(sprite, track.trim, pulse);
    } else if (s < 0.48) {
      // A distant bloom occupies just a few pixels. Keep its silhouette
      // without painting overlapping sub-pixel leaf details.
      sprite(-10, -6, 20, 6, ink);
      sprite(-5 + pulse, -12, 9, 9, "#166578");
      sprite(-3 + pulse, -13, 5, 4, track.trim);
    } else {
      rosette(sprite, track.trim, pulse, Math.sin(postDistance + side));
    }
  }
}
