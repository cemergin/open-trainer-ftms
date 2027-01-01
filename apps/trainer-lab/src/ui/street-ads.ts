import { prop, type RoadProp } from "./scene-scale";
import { lettering, oval } from "./roadside-details";
import type { Paint } from "./road";
import {
  ink,
  shade,
  cream,
  gold,
  pink,
  aqua,
  teal,
  rust,
  line,
  box,
  cycle,
  person,
  arm,
  stand,
  offset,
} from "./street-ink";

export function billboard(p: Paint, accent: string): void {
  for (const x of [-15, 15]) stand(p, x);
  box(p, -28, -42, 56, 30, shade);
  p(-26, -40, 52, 25, accent);
  p(-25, -39, 50, 23, ink);
  for (const x of [-19, -2, 15]) p(x, -43, 5, 2, cream);
}

function pump(p: Paint, t: number): void {
  billboard(p, gold);
  lettering(p, "PREMIUM AIR", -36, 1.08, cream);
  lettering(p, "$9.99/MO", -27, 1.35, gold);
  const y = -15 + 3 * Math.sin(t * 4);
  line(p, -8, -6, -8, -13, 2, ink);
  line(p, -8, -13, -2, -10, 2, ink);
  p(-1, y, 2, -y - 4, ink);
  box(p, -4, y - 2, 9, 4, pink);
  box(p, -3, -10, 6, 10, aqua);
  p(-6, -2, 12, 2, ink);
}

function trial(p: Paint, t: number): void {
  const n = 3 - Math.floor(cycle(t / 3) * 4);
  billboard(p, pink);
  lettering(p, "FREE TRIAL", -36, 1.1, cream);
  lettering(p, "00:0" + String(n), -28, 1.8, n === 0 ? pink : aqua);
  p(-22, -18, 1 + 43 * cycle(t / 3), 1, pink);
}

function graffiti(p: Paint, t: number): void {
  billboard(p, cream);
  lettering(p, "YOUR BIKE.", -36, 1.1, cream);
  lettering(p, "OUR SOFTWARE.", -26, 0.94, cream);
  const swipe = cycle(t / 4);
  for (let i = 0; i < 3; i++) {
    const x = -23 + 46 * Math.min(1, Math.max(0, swipe * 7 - i));
    line(p, -23, -22 + i * 3, x, -26 + i * 3, 2, pink);
    if (x > 10) p(6 + i * 4, -22, 1, 6 + i, pink);
  }
  if (swipe > 0.5) {
    p(-18, -28, 36, 10, pink);
    lettering(p, "YOURS", -27, 1.5, ink);
  }
}

function vendor(p: Paint, t: number): void {
  box(p, -19, -43, 38, 43, teal);
  p(-17, -41, 34, 12, ink);
  lettering(p, "CADENCE", -40, 1.1, cream);
  lettering(p, "PRO+", -34, 0.85, aqua);
  box(p, -16, -28, 24, 18, shade);
  for (const x of [-10, -3, 4]) {
    oval(p, x, -20, 3, 3, gold);
    line(p, x, -20, x + 2 * Math.sin(t * 4), -20 + 2 * Math.cos(t * 4), 1.5, ink);
  }
  p(10, -26, 5, 12, ink);
  p(11, -24, 3, 1, cream);
  p(11, -18, 3, 2, pink);
  p(-14, -9, 22, 6, ink);
  oval(p, -4, -8 + 4 * cycle(t), 2, 2, gold);
}

function ownership(p: Paint, t: number): void {
  billboard(p, aqua);
  lettering(p, "YOU OWN", -37, 1.55, aqua);
  lettering(p, "THIS BIKE", -26, 1.31, cream);
  for (let i = 0; i < 12; i++)
    p(-23 + i * 4, -16, 2, 1, (i + Math.floor(t * 4)) % 3 ? teal : cream);
}

function errorSign(p: Paint, t: number): void {
  billboard(p, pink);
  const phase = cycle(t / 5);
  if (phase < 0.52) {
    lettering(p, "404", -38, 1.7, pink);
    lettering(p, "SUBSCRIPTION", -29, 1, cream);
    lettering(p, "NOT FOUND", -23, 1, aqua);
    if (phase > 0.4) p(-24, -36 + 14 * cycle(t * 5), 48, 2, teal);
    return;
  }
  const s = 2.5 + 0.2 * Math.sin(t * 6);
  for (let i = 0; i < 5; i++) p((i - 5) * s, -31 + i * s, (10 - i * 2) * s, s + 0.1, pink);
  for (const x of [-3.8, 0.8]) p(x * s, -31 - s, 3 * s, s, pink);
  p(-3.5 * s, -30, 2 * s, 2, cream);
}

export const ads = [pump, trial, graffiti, vendor].map((draw) => prop(draw, 44, 56, 2.6));
export const rareSigns = [ownership, errorSign].map((draw) => prop(draw, 44, 56, 2.6));

function pigeon(p: Paint, t: number, fly: boolean): void {
  const y = fly ? -23 + Math.sin(t * 9) * 4 : -6;
  const x = fly ? Math.sin(t * 4) * 6 : 0;
  if (fly) for (let i = 0; i < 3; i++) p(x - 18, y - 3 + i * 3, 6 + i, 1, cream);
  else for (const foot of [-3, 2]) p(foot, -4, 1, 4, gold);
  oval(p, x, y, 9, 5, ink);
  oval(p, x, y, 8, 4, "#9187ad");
  oval(p, x + 6, y - 5, 4, 5, ink);
  oval(p, x + 6, y - 5, 3, 4, teal);
  p(x + 7, y - 7, 1.5, 1.5, cream);
  p(x + 9, y - 5, 4, 2, gold);
  const tip = fly ? 10 * Math.sin(t * 16) : 1;
  line(p, x, y, x - 9, y + tip, 6, ink);
  line(p, x, y - 1, x - 9, y + tip - 1, 4, shade);
  line(p, x - 3, y - 2, x - 8, y + tip - 2, 1, cream);
}

export const reactions: RoadProp[] = [
  prop((p, t, e) => pigeon(p, t, !!e?.sprint), 40, 50, 1.65),
  prop(
    (p, _t, e) => {
      const beat = e?.beat ?? 0;
      person(p, rust, beat);
      box(p, -8, -35, 14, 4, teal);
      line(p, 0, -13, 15, -24, 5, ink);
      line(p, 0, -13, 15, -24, 2, gold);
      oval(p, -3, -13, 7, 6, ink);
      oval(p, -3, -13, 6, 5, gold);
      oval(p, -1, -14, 2.5, 2.5, ink);
      arm(p, -5, -21, -4, -15 + beat * 3, rust);
      if (e?.pedaling) {
        const notes = offset(p, 13, -33 + beat * 3);
        oval(notes, 0, 0, 2, 1.5, aqua);
        notes(1, -6, 1, 6, aqua);
        notes(2, -6, 3, 2, aqua);
      }
    },
    44,
    38,
    2,
  ),
  prop(
    (p, t, e) => {
      const cheer = e?.onTarget;
      person(p, teal, cheer ? 0 : 2);
      p(0, -21, 2, 6, pink);
      for (const s of [-1, 1])
        arm(p, s * 5, -21, s * 10, cheer ? -32 + 2 * Math.sin(t * 7) : -16, teal);
      box(p, -16, -13, 32, 5, rust);
      for (const x of [-12, 10]) p(x, -9, 3, 9, ink);
      box(p, -10, -16, 20, 4, shade);
      if (!cheer) {
        box(p, -9, -25, 18, 11, shade);
        oval(p, 0, -20, 2, 1.5, aqua);
      } else for (const x of [-8, 0, 8]) p(x, -41, 2, 4, gold);
    },
    42,
    35,
    2,
  ),
];
