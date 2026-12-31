import { helmet } from "./rider-head";
import { material, studioLight, type RiderLight } from "./rider-material";
import { bike, mmPerUnit, legPose, projectRider as project, type Point } from "./rider-geometry";
import type { RiderKit } from "../rider-kit";
type Paint = (x: number, y: number, w: number, h: number, color: string) => void;

const ink = "#100e29",
  white = "#fffbe6",
  rim = "#8a8fc0",
  steel = "#4c527b",
  red = "#ff385e",
  shade = "#2a174e70",
  shine = "#ffffff88";
// Three-bit rows let number strokes render as a single horizontal run.
const digits = [
  [7, 5, 5, 5, 7],
  [2, 6, 2, 2, 7],
  [7, 1, 7, 4, 7],
  [7, 1, 7, 1, 7],
  [5, 5, 7, 1, 1],
  [7, 4, 7, 1, 7],
  [7, 4, 7, 5, 7],
  [7, 1, 3, 2, 2],
  [7, 5, 7, 5, 7],
  [7, 5, 7, 1, 7],
];

// For a split row (101), draw the left stroke separately.
const offsetByBits = [0, 2, 1, 1, 0, 2, 0, 0];
const widthByBits = [0, 1, 1, 2, 1, 1, 2, 3];
// Print the digits between the yoke and pockets. Match the jersey's
// narrowing width, centre line and shoulder roll for every row.
function bib(p: Paint, kit: RiderKit, high: Point, waist: Point): void {
  const pigment = kit.jersey === "#34344f" || kit.jersey === "#4967fa" ? white : ink;
  for (const side of [0, 1]) {
    const digit = side ? kit.number % 10 : Math.floor(kit.number / 10);
    digits[digit]?.forEach((bits, row) => {
      const t = 0.284 + row * 0.088;
      const [cx, cy] = mix(high, waist, t);
      const width = 1 - 0.04 * row;
      const x = cx + (side ? 0.25 : -3.75) * width;
      if (bits === 5) p(x, cy, width, 1.21, pigment);
      p(x + (offsetByBits[bits] ?? 0) * width, cy, (widthByBits[bits] ?? 1) * width, 1.21, pigment);
    });
  }
}

// Render convex sections in half-unit strips with a continuous shaded edge.
// A profile is [distance along the segment, half width] in sprite units.
type Profile = readonly (readonly [number, number])[];
function section(
  p: Paint,
  light: RiderLight,
  a: Point,
  b: Point,
  profile: Profile,
  color: string,
): void {
  const tones = material(color, light.cool);
  const edge = 0.44;
  const side = light.side;
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const count = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 2.8);
  let i = 1;
  for (let j = 0; j <= count; j++) {
    const t = j / Math.max(1, count);
    const x = a[0] + dx * t,
      y = a[1] + dy * t;
    while (t > (profile[i]?.[0] ?? 1)) i++;
    const left = profile[i - 1],
      right = profile[i];
    if (!left || !right) continue;
    const r = left[1] + ((right[1] - left[1]) * (t - left[0])) / (right[0] - left[0]);
    p(x - r - edge, y, r * 2 + 2 * edge, 0.55, ink);
    p(x - r, y, r * 2, 0.55, color);
    // Sweep a narrow band of reflected light round the bulge. Taper the
    // highlights at the joints instead of striping the entire limb.
    const arc = 4 * t * (1 - t);
    const width = 0.32 + arc * 0.18;
    const lit = side > 0 ? x + (1 - width) * r : x - r;
    p(lit, y, r * width, 0.55, tones.light);
    p(side > 0 ? x - r : x + 0.24 * r, y, 0.76 * r, 0.55, tones.half);
    p(side > 0 ? x - r : x + 0.57 * r, y, 0.43 * r, 0.55, tones.shadow);
    if (arc > 0.24) {
      const shine = 0.16 * arc * r;
      p(x + side * r * (0.92 - 0.21 * arc) - shine / 2, y, shine, 0.55, tones.glint);
      p(side > 0 ? x - r : x + 0.86 * r, y, r * 0.14, 0.55, tones.bounce);
    }
  }
}

function mix(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function stroke(p: Paint, a: Point, b: Point, w: number, color: string): void {
  const count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.min(0.62, w));
  for (let k = 0; k <= count; k++) {
    const [x, y] = mix(a, b, k / Math.max(1, count));
    p(x - w / 2, y - w / 2, w, w, color);
  }
}

function wheel(p: Paint, hub: Point, angle: number): void {
  const [cx, cy] = hub;
  const radius = bike.radius / mmPerUnit;
  for (let i = 0; i < 6; i++) {
    const a = angle + (i * Math.PI) / 6;
    const x = Math.cos(a) * 3.2,
      y = Math.sin(a) * 10.8;
    stroke(p, [cx - x, cy - y], [cx + x, cy + y], 0.35, i % 3 ? "#181934ab" : "#abaeccaa");
  }
  // A deep carbon rim with a thin gum sidewall and valve mark.
  for (let i = 0; i < 50; i++) {
    const t = (i + 0.5) / 25 - 1;
    const factor = Math.sqrt(1 - t * t);
    const outer = 3.79 * factor;
    const width = Math.min(outer, 1.22 / factor);
    const y = cy + (i / 25 - 1) * radius;
    for (const side of [-1, 1]) {
      const edge = cx + side * outer;
      p(side === 1 ? edge - width : edge, y, width, radius / 25, ink);
      if (factor > 0.46)
        p(edge - side * 0.57 - 0.17, y, 0.36, radius / 25, side < 0 ? "#e6ad87" : "#905967");
      if (i > 13 && i < 36 && side === 1) p(edge - 1.1, y, 0.26, radius / 25, "#546183");
      if (i > 7 && i < 18 && side === -1) p(edge + 0.88, y, 0.35, radius / 25, rim);
    }
  }
  // Pair of moving decals on the deep rim. Keep them inset from the tyre.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const a = angle + i * 0.056;
      const u = cx + side * Math.cos(a) * 2.86;
      const v = cy + side * Math.sin(a) * 10.85;
      p(u - 0.23, v - 0.35, 0.46, 0.7, i < 2 ? white : rim);
    }
  }
  p(cx + Math.cos(angle) * 3.1 - 0.32, cy + Math.sin(angle) * 10.7, 0.64, 0.78, white);
  p(cx - 1, cy - 1, 2, 2, ink);
  p(cx - 0.65, cy - 0.6, 1.3, 0.8, rim);
}

// Sparse highlights on the loaded and return runs. Index them by crank
// angle, so coasting freezes the chain while the spokes keep turning.
function chain(p: Paint, crank: number): void {
  stroke(p, [1, 48], [7, 47.2], 0.55, steel);
  stroke(p, [3, 53.4], [8, 53], 0.56, rim);
  const travel = (crank * 6) / (2 * Math.PI);
  for (let i = 0; i < 4; i++) {
    const t = (i + travel - Math.floor(travel)) / 4;
    p(1 + 6 * t, 48 - 0.8 * t, 0.56, 0.33, white);
    p(8 - 5 * t, 53 + 0.4 * t, 0.52, 0.34, steel);
  }
}

function bicycle(p: Paint, color: string, angle: number, crank: number): void {
  const axle = project(bike.axle),
    front = project(bike.front),
    bottom = project(bike.bottom);
  const seat = project(bike.seat),
    head = project(bike.head),
    stem = project(bike.stem);
  const tube = (a: Point, b: Point, width: number): void => {
    stroke(p, a, b, width + 0.85, ink);
    stroke(p, a, b, width, color);
    stroke(p, a, b, 0.4, shine);
  };
  wheel(p, front, angle);
  tube(front, head, 1.28);
  tube(head, seat, 1.4);
  tube(project([887, 716]), bottom, 1.85);
  tube(bottom, seat, 1.25);
  // A small bidon follows the down tube, behind the moving right knee.
  const bottle = project([608, 534]);
  const cap = project([738, 687]);
  stroke(p, bottle, cap, 2.85, ink);
  stroke(p, bottle, cap, 2.06, white);
  stroke(p, mix(bottle, cap, 0.15), mix(bottle, cap, 0.52), 2.16, steel);
  stroke(p, mix(bottle, cap, 0.63), mix(bottle, cap, 0.8), 2.05, color);
  p(cap[0] - 0.7, cap[1] - 1.36, 1.58, 0.86, ink);
  stroke(p, project(bike.saddle), seat, 1.6, ink);
  stroke(p, head, stem, 1.7, ink);
  stroke(p, [3, 26], [5, 26], 2.7, ink);
  tube(project(bike.axle, -60), seat, 0.8);
  wheel(p, axle, angle);
  tube(project(bike.axle, 48), seat, 0.88);
  tube(project(bike.axle, 48), bottom, 1);
  // Drivetrain on the rider's right.
  chain(p, crank);
  p(1, 49, 2.8, 2.1, steel);
  p(1.3, 49.5, 1.4, 0.72, white);
  stroke(p, [2, 50], [3, 53], 1.27, ink);
  p(2.55, 52.5, 0.75, 0.75, rim);
  p(4.8, 47, 3.4, 6, ink);
  p(5.25, 47.7, 2.2, 4.5, steel);
  p(5.6, 48.4, 1.6, 3.3, ink);
  // Machined cassette, pulley and a seat-post light with a white core.
  for (let i = 0; i < 4; i++) {
    p(0.85 + i * 0.42, 47.9 + i * 0.2, 0.34, 3.6 - i * 0.4, i % 2 ? steel : rim);
  }
  p(1.8, 49.52, 1.6, 0.55, white);
  p(2.12, 52, 1.7, 1.7, ink);
  p(2.53, 52.56, 0.85, 0.66, rim);
  p(1.56, 28.74, 3, 1.68, ink);
  p(0.64, 28.41, 4.8, 2.45, "#ff345b40");
  p(1.86, 29, 2.35, 0.98, red);
  p(2.22, 29, 1.3, 0.42, white);
}

function shoe(p: Paint, heel: Point, toe: Point, pedal: Point, kit: RiderKit): void {
  const [x, y] = heel;
  stroke(p, heel, toe, 3.5, ink);
  stroke(p, heel, toe, 2.35, white);
  stroke(p, [x - 1, y + 1.2], [toe[0] + 0.7, toe[1] + 1.1], 0.68, steel);
  // Carbon sole, heel cup and two dials along the outer edge of the shoe.
  p(x - 1.52, y - 1.25, 2.34, 1.72, white);
  p(x - 1.52, y - 0.62, 0.54, 1.62, shade);
  p(x - 1.15, y - 0.5, 2, 0.87, red);
  p(x - 0.72, y + 0.39, 1.4, 0.45, kit.shorts);
  for (const t of [0.55, 0.85]) {
    const [u, v] = mix(heel, toe, t);
    p(u + 0.22, v - 0.93, 0.65, 0.8, steel);
  }
  p(pedal[0] - 0.66, pedal[1] - 0.22, 1.32, 0.56, ink);
}

function leg(
  p: Paint,
  light: RiderLight,
  kit: RiderKit,
  phase: number,
  reach: number,
  side: number,
): void {
  const pose = legPose(phase, reach);
  const offset = side * 103;
  const hip = project(bike.hip, offset);
  const knee = project(pose.knee, offset + side * 12);
  const ankle = project(pose.ankle, offset);
  const pedal = project(pose.pedal, offset);
  stroke(p, project(bike.bottom, side * 52), pedal, 1.4, ink);
  stroke(p, project(bike.bottom, side * 52), pedal, 0.45, rim);
  const hem = mix(hip, knee, 0.64);
  section(
    p,
    light,
    hem,
    knee,
    [
      [0, 2.3],
      [0.4, 2.08],
      [0.85, 1.75],
      [1, 1.7],
    ],
    kit.skin,
  );
  section(
    p,
    light,
    knee,
    ankle,
    [
      [0, 1.7],
      [0.075, 1.54],
      [0.19, 1.94],
      [0.33, 2],
      [0.52, 1.63],
      [0.69, 1.19],
      [1, 1.02],
    ],
    kit.skin,
  );
  section(
    p,
    light,
    mix(knee, ankle, 0.63),
    ankle,
    [
      [0, 1.51],
      [0.8, 1.1],
      [1, 1.3],
    ],
    white,
  );
  const kneeTone = material(kit.skin, light.cool);
  stroke(
    p,
    [knee[0] - 1.14, knee[1] - 0.5],
    [knee[0] - 0.36, knee[1] + 0.33],
    0.46,
    kneeTone.shadow,
  );
  stroke(
    p,
    [knee[0] - 0.36, knee[1] + 0.33],
    [knee[0] + 0.71, knee[1] - 0.48],
    0.41,
    kneeTone.half,
  );
  const [x, y] = mix(knee, ankle, 0.68);
  // A curved calf shadow and a narrow contrast band above the sock.
  const calf = mix(knee, ankle, 0.3);
  const tendon = mix(knee, ankle, 0.56);
  stroke(p, [calf[0] + 0.72, calf[1]], [tendon[0] + 0.08, tendon[1]], 0.65, shade);
  stroke(p, [calf[0] - 1.48, calf[1] - 1.4], [calf[0] - 1.3, calf[1] + 1.1], 0.48, shine);
  p(x - 1.42, y, 2.84, 0.6, kit.jersey);
  p(x + 0.32, y + 0.9, 0.5, 1.2, steel);
  shoe(p, project(pose.heel, offset), project(pose.toe, offset), pedal, kit);
  section(
    p,
    light,
    hip,
    hem,
    [
      [0, 3.1],
      [0.33, 3.33],
      [0.76, 2.89],
      [1, 2.45],
    ],
    kit.shorts,
  );
  // The quadriceps catch a narrow highlight just below the gripper.
  const quad = mix(hem, knee, 0.42);
  stroke(p, [hem[0] - 1.48, hem[1] + 0.74], [quad[0] - 1.33, quad[1]], 0.58, "#ffe3b975");
  stroke(p, [quad[0] + 1.22, quad[1]], [knee[0] + 0.65, knee[1]], 0.68, "#4e1c3f52");
  const panel = mix(hip, hem, 0.46);
  stroke(p, [panel[0] + side * 2.28, panel[1]], [hem[0] + side * 1.78, hem[1] - 1.6], 0.66, shade);
  const piping = mix(hip, hem, 0.56);
  stroke(
    p,
    [piping[0] + side * 2.66, piping[1]],
    [hem[0] + side * 2.1, hem[1] - 1.4],
    0.42,
    "#bebfe98c",
  );
  const wrap = material(kit.shorts, light.cool);
  for (let i = -6; i <= 6; i++) {
    const x = hem[0] + i * 0.38 - 0.2;
    const y = hem[1] - 0.05 - 0.012 * i * i + side * i * 0.034;
    p(x, y - 0.96, 0.43, 1.29, wrap.shadow);
    p(x, y - 0.62, 0.43, 0.5, kit.jersey);
    p(x, y + 0.23, 0.43, 0.43, "#24133156");
  }
}

const waist: Point = [2.65, 22.7];
const waistRadius = 5.86;

// Project the pocket openings and gripper on the same curved waist.
// Side panels turn away from the viewer, with the near hip rolling a
// little lower on the downstroke. Cover the flat base of the torso.
function waistband(p: Paint, light: RiderLight, kit: RiderKit, phase: number): void {
  const fabric = material(kit.jersey, light.cool);
  const columns = 33;
  const step = (2 * waistRadius) / columns;
  for (let i = 0; i < columns; i++) {
    const u = ((i + 0.5) * 2) / columns - 1;
    const x = waist[0] - waistRadius + i * step;
    const curve = Math.sqrt(1 - u * u);
    const hem = waist[1] - 1.02 + 1.83 * curve + u * (0.13 + 0.22 * phase);
    const top = hem - 2.58 - 0.47 * curve;
    const facing = u * light.side;
    const panel = facing < -0.58 ? fabric.shadow : facing < -0.15 ? fabric.half : kit.jersey;
    const edge = facing < -0.5 ? fabric.half : fabric.glint;
    const seam = i === 9 || i === 22;
    p(x, top, step, hem - top, fabric.shadow);
    p(x, top + 0.15, step, hem - top - 0.82, seam ? fabric.shadow : panel);
    if (!seam) p(x, top + 0.15, step, 0.29, edge);
    p(x, hem - 0.58, step, 0.38, edge);
    p(x, hem - 0.2, step, Math.max(0.41, waist[1] + 0.78 - hem), ink);
    if (i >= 25 && i <= 28) p(x, top + 0.85, step, 0.56, i === 25 ? white : ink);
  }
}

function back(p: Paint, light: RiderLight, kit: RiderKit, sway: number, phase: number): void {
  const high: Point = [6.65 + sway, 10.25];
  section(
    p,
    light,
    high,
    waist,
    [
      [0, 3.1],
      [0.09, 5.9],
      [0.23, 7.4],
      [0.36, 7.3],
      [0.62, 5.95],
      [0.8, 5.38],
      [1, waistRadius],
    ],
    kit.jersey,
  );
  // Curve the raglan panels into the collar. The shoulder further from
  // the key light picks up the sky, with a short occlusion below the neck.
  const jersey = material(kit.jersey, light.cool);
  for (const d of [-1, 1]) {
    const panel = d === light.side ? jersey.glint : jersey.half;
    for (let i = 0; i < 6; i++) {
      const v = i / 5;
      const width = 0.6 + 2.1 * Math.sin(Math.PI * v);
      const cx = 6.3 + sway + d * (2.45 + 2.54 * v) - 0.65 * v;
      p(cx - width / 2, 10.84 + v * 2.48, width, 0.58, panel);
    }
  }
  stroke(p, [4.3 + sway, 11.73], [7.95 + sway, 12.19], 1.1, jersey.shadow);
  stroke(p, [4.3 + sway, 12.08], [7.95 + sway, 12.5], 0.39, jersey.light);
  // Connect the sleeve cap to a high collar, curving the seam over
  // the trapezius instead of leaving stepped gaps at the neckline.
  for (const d of [-1, 1]) {
    for (let i = 0; i < 17; i++) {
      const t = i / 16,
        x = 6.3 + sway + d * (1.32 + t * 5.21);
      const y = 10.1 + 1.69 * t * t + 0.34 * d * t;
      p(x - 0.36, y - 0.28, 0.72, 0.49, ink);
      p(x - 0.36, y + 0.14, 0.72, 0.67, d === light.side ? jersey.glint : jersey.light);
    }
  }
  stroke(p, [-1.34 + sway, 12.07], [0.95 + sway, 10.68], 0.56, ink);
  stroke(p, [0.95 + sway, 10.68], [4.61 + sway, 9.96], 0.56, ink);
  stroke(p, [9.18 + sway, 10.17], [12.76 + sway, 11.73], 0.58, ink);
  // Shoulder blades and tension folds under the jersey, clear of the bib.
  stroke(p, [3.55 + sway, 12.26], [6.06 + sway, 12.89], 0.62, "#fffaaf93");
  stroke(p, [9.26 + sway, 11.56], [10.32 + sway, 13.85], 0.75, "#37204955");
  for (const direction of [-1, 1]) {
    const [cx, cy] = mix(high, waist, 0.7);
    stroke(
      p,
      [cx + direction * 5.12, cy - 0.61],
      [cx + direction * 3.4, cy + 0.3],
      0.53,
      "#351e4659",
    );
    stroke(
      p,
      [cx + direction * 4.92, cy + 0.11],
      [cx + direction * 3.83, cy + 0.62],
      0.4,
      "#fff2be94",
    );
  }
  // The sunlit side panel sweeps into the waist.
  stroke(p, [0.6 + sway, 14.6], [-0.82, 18.85], 0.88, white);
  stroke(p, [0.98 + sway, 15.2], [0.04, 18.8], 0.54, shade);
  stroke(p, [4 + sway, 11.3], [1.4 + sway, 14.6], 0.52, shine);
  stroke(p, [10 + sway, 11.3], [11.4 + sway, 14.2], 0.52, shade);
  stroke(p, [11.4 + sway, 14.2], [8.55, 19.9], 0.8, shade);
  stroke(p, [4 + sway, 12.3], [8 + sway, 11.8], 0.65, "#fff7c89c");
  // Contrasting sweeps follow the shoulder seam.
  stroke(p, [1.2 + sway, 13.7], [4.7 + sway, 10.85], 0.54, jersey.glint);
  stroke(p, [10.4 + sway, 11.05], [13.3 + sway, 14.6], 0.72, jersey.shadow);
  stroke(p, [10.8 + sway, 10.9], [13.55 + sway, 14.3], 0.4, jersey.glint);
  // Tapered mesh panels follow the rider’s back, leaving the print clear.
  for (let i = 0; i < 6; i++) {
    const t = 0.31 + i * 0.08;
    const [x, y] = mix(high, waist, t);
    const edge = 6.13 - i * 0.27;
    p(x + edge - 0.65, y, 1.15, 0.65, "#17162b77");
    p(x - edge, y, 0.64, 0.58, "#fffdddcd");
  }
  stroke(p, [1.05 + sway, 13.48], [4.72 + sway, 11.74], 0.46, ink);
  stroke(p, [9.27 + sway, 12.04], [11.75 + sway, 13.5], 0.53, white);
  bib(p, kit, high, waist);
  waistband(p, light, kit, phase);
}

function arm(p: Paint, light: RiderLight, kit: RiderKit, side: number, sway: number): void {
  const shoulder: Point = [6.12 + sway + side * 6.28, 11.96 + side * (0.55 + sway * 0.4)];
  const elbow: Point = [4.4 + side * 10.34 + sway * 0.42, 20.92 + side * (0.47 + sway * 0.35)];
  const hand = project(bike.hood, side * 182);
  const cuff = mix(shoulder, elbow, 0.59);
  stroke(p, project(bike.stem), hand, 1.25, ink);
  stroke(p, hand, [hand[0] - 1.3, hand[1] + 3.4], 1.75, ink);
  stroke(p, [hand[0] - 1.3, hand[1] + 3.4], [hand[0] - 2.8, hand[1] + 3.25], 1.3, ink);
  const wrist = mix(elbow, hand, 0.84);
  // The forearm turns away over the hoods. In this view the far
  // elbow is almost end-on, with a rounded silhouette at the bend.
  const flesh = material(kit.skin, light.cool);
  for (let j = 0; j <= 12; j++) {
    const t = j / 12,
      [x, y] = mix(elbow, wrist, t);
    const r = 1.35 + 0.22 * Math.sin(Math.PI * t) - 0.48 * t;
    p(x - 0.44, y - r - 0.38, 0.88, 2 * r + 0.76, ink);
  }
  for (let j = 0; j < 13; j++) {
    const t = j / 12,
      [x, y] = mix(elbow, wrist, t);
    const r = 1.31 + 0.18 * Math.sin(Math.PI * t) - 0.52 * t;
    p(x - 0.31, y - r, 0.62, r * 2, flesh.half);
    p(x - 0.31, y - r, 0.62, r * 1.36, kit.skin);
    p(x - 0.31, y - r, 0.62, 0.34, flesh.light);
  }
  section(
    p,
    light,
    cuff,
    elbow,
    [
      [0, 1.54],
      [0.35, 1.61],
      [0.77, 1.28],
      [1, 1.16],
    ],
    kit.skin,
  );
  section(
    p,
    light,
    shoulder,
    cuff,
    [
      [0, 1.27],
      [0.16, 1.89],
      [0.42, 2.1],
      [1, 1.71],
    ],
    kit.jersey,
  );
  // Round the exposed tip of the elbow below the sleeve.
  for (let row = 0; row < 5; row++) {
    const r = 1.23 * Math.sqrt(1 - ((row + 0.4) / 5) ** 2);
    const y = elbow[1] + 0.35 + row * 0.29;
    p(elbow[0] - r - 0.4, y, 2 * r + 0.8, 0.45, ink);
    if (row < 4) p(elbow[0] - r, y, 2 * r, 0.32, row < 2 ? kit.skin : flesh.half);
  }
  for (let j = -5; j <= 5; j++) {
    const x = cuff[0] + j * 0.31 - 0.15,
      y = cuff[1] - 0.4 - j * side * 0.085;
    p(x, y - 0.6, 0.36, 1.37, ink);
    p(x, y - 0.18, 0.36, 0.47, white);
  }
  const cap = mix(shoulder, cuff, 0.36);
  stroke(p, [shoulder[0] - 0.45, shoulder[1]], [cap[0] + 1.52 * side, cap[1]], 0.63, shine);
  for (let i = 0; i < 3; i++) {
    const [x, y] = mix(shoulder, cuff, 0.53 + i * 0.085);
    p(x + side * (0.45 - 0.48 * i) - 0.28, y, 0.78, 0.62, ink);
  }
  stroke(p, [hand[0] - 0.62, hand[1] + 1.56], [hand[0] - 1.3, hand[1] + 2.96], 0.56, steel);
  stroke(p, [hand[0] - 0.92, hand[1] - 0.89], [hand[0] + 0.05, hand[1] + 0.81], 2.44, ink);
  p(hand[0] - 1.39, hand[1] - 1.35, 2.94, 2.66, ink);
  for (let j = 0; j < 3; j++) {
    p(hand[0] - 0.56 + j * 0.54, hand[1] + 0.46 - j * 0.16, 0.38, 0.76, steel);
  }
  p(hand[0] - 1.12, hand[1] - 0.9, 2.35, 0.8, kit.bike);
  p(hand[0] + 0.55, hand[1] - 0.64, 0.68, 1.52, steel);
  p(hand[0] - 0.8, hand[1] - 0.88, 1.33, 0.48, white);
  p(hand[0] - 0.55, hand[1] + 1.25, 0.66, 0.84, rim);
}

function chase(
  p: Paint,
  light: RiderLight,
  kit: RiderKit,
  phase: number,
  reach: number,
  wheelAngle: number,
): void {
  // The upper body follows the downstroke with a small phase lag.
  const sway = phase * 0.72 - reach * 0.26;
  const compression = 0.28 * reach * reach;
  // Keep the hands planted. The back and collar settle together on each stroke.
  const torso: Paint = (x, y, w, h, c) =>
    p(x, y + compression * Math.max(0, (22.7 - y) / 12.45), w, h, c);
  leg(p, light, kit, -phase, -reach, -1);
  bicycle(p, kit.bike, wheelAngle, Math.atan2(phase, reach));
  arm(p, light, kit, -1, sway);
  leg(p, light, kit, phase, reach, 1);
  section(
    p,
    light,
    [2.65, 21.8],
    [2, 27.8],
    [
      [0, 5.3],
      [0.35, 6.25],
      [0.68, 6.16],
      [1, 4.4],
    ],
    kit.shorts,
  );
  // Two curved seat panels meet the thighs at the saddle. The pelvis
  // rocks much less than the shoulders on the downstroke.
  const shorts = material(kit.shorts, light.cool);
  for (const d of [-1, 1]) {
    const cx = 2.04 + 2.7 * d;
    for (let row = 0; row < 8; row++) {
      const v = row / 7,
        width = 2.52 * Math.sqrt(1 - (v * 1.8 - 0.85) ** 2);
      const u = cx + d * 0.23 * phase;
      const y = 23.35 + row * 0.5 + d * 0.22 * phase;
      p(u - width, y, width * 2, 0.55, row > 5 ? shorts.shadow : kit.shorts);
      p(
        u + width * light.side * 0.5 - width * 0.23,
        y,
        width * 0.46,
        0.55,
        row < 4 ? shorts.light : shorts.half,
      );
    }
  }
  stroke(p, [-3.15, 23.78], [-1.28, 25.6], 0.48, shine);
  stroke(p, [1.68, 23.46], [0.94, 26.98], 0.67, shade);
  stroke(p, [6.82, 23.52], [4.78, 26.75], 0.94, shade);
  stroke(p, [4.78, 26.75], [2.18, 27.46], 0.65, shade);
  p(-0.45, 27.85, 4.32, 0.91, ink);
  p(0.63, 28.18, 2.21, 0.48, rim);
  arm(p, light, kit, 1, sway);
  back(torso, light, kit, sway, phase);
  helmet(
    (x, y, w, h, c) => p(6.3 + x + sway * 0.91, y + compression, w, h, c),
    light,
    kit.helmet,
    kit.skin,
  );
}

export function cyclist(
  rect: Paint,
  x: number,
  y: number,
  size: number,
  kit: RiderKit,
  phase: number,
  pedalReach = 0,
  wheelAngle = Math.atan2(phase, pedalReach),
  light: RiderLight = studioLight,
): void {
  const unit = size / 2;
  const pixel: Paint = (a, b, w, h, c) =>
    rect(x + a * unit, y + (b - 62) * unit, w * unit, h * unit, c);
  if (size < 0.8) {
    // Even a distant rider has separate wheels, a hunched back and a
    // swept helmet. Keep these silhouettes clean at a handful of pixels.
    for (const [cx, cy] of [
      [10, 44],
      [0, 49],
    ] as const) {
      pixel(cx - 2, cy - 12, 4, 25, ink);
      pixel(cx - 3, cy - 8, 6, 17, ink);
      pixel(cx - 1, cy - 9, 2, 17, steel);
    }
    stroke(pixel, [0, 49], [3, 26], 1.85, kit.bike);
    stroke(pixel, [10, 44], [12, 23], 1.45, kit.bike);
    for (const d of [-1, 1]) {
      const x = 3 + 5 * d;
      const knee = 38 + phase * d * 5;
      pixel(x - 2, 26, 5, knee - 26, kit.shorts);
      pixel(x - 1, knee, 3, 9, kit.skin);
      pixel(x - 1, knee + 8, 4, 4, white);
      pixel(4 + d * 10, 15, 3, 9, ink);
      pixel(4 + d * 10, 16, 2, 6, kit.skin);
    }
    pixel(-4, 21, 14, 8, ink);
    pixel(-3, 22, 12, 5, kit.shorts);
    pixel(-4, 12, 18, 10, ink);
    pixel(-3, 12, 16, 6, kit.jersey);
    pixel(-2, 16, 12, 6, kit.jersey);
    pixel(2, 14, 5, 4, ink);
    pixel(-2, 20, 12, 1, white);
    pixel(1, 21, 6, 1, white);
    pixel(3, 6, 7, 6, ink);
    pixel(1, 2, 12, 6, ink);
    pixel(3, 0, 9, 3, ink);
    pixel(2, 3, 10, 3, kit.helmet);
    pixel(4, 1, 7, 2, white);
    return;
  }
  const angle = Math.atan2(phase, pedalReach);
  chase(pixel, light, kit, Math.sin(angle), Math.cos(angle), wheelAngle);
}
