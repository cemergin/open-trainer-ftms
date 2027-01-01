import { prop, type RoadProp } from "./scene-scale";
import type { Paint } from "./road";
import type { City } from "./circuit-map";
import { burnBarrel } from "./burn-barrel";
import { lettering, oval } from "./roadside-details";
import { billboard } from "./street-ads";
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
  wheel,
} from "./street-ink";

function crypto(p: Paint, t: number): void {
  box(p, -16, -45, 32, 45, teal);
  p(-14, -42, 2, 37, aqua);
  box(p, -18, -46, 36, 10, shade);
  lettering(p, "CRYPTO", -44, 1.2, gold);
  p(-14, -35, 28, 20, ink);
  for (let i = 0; i < 4; i++) p(-13, -32 + i * 5, 26, 0.5, shade);
  const progress = cycle(t / 3);
  for (let i = 0; i < 24 * progress; i++) {
    const crash = i > 17;
    const y = crash ? -33 + 3 * (i - 17) : -19 - i * 0.79 + 1.4 * Math.sin(i);
    p(i - 13, y, 1.5, crash ? 3 : 2, crash ? pink : aqua);
  }
  box(p, -14, -14, 28, 6, shade);
  p(-9, -12, 18, 1, ink);
  for (let i = 0; i < 3; i++) p(4 + 3 * i, -6, 2, 2, cream);
  if (progress > 0.78) lettering(p, "SELL", -29, 1.3, pink);
}

function overtime(p: Paint, t: number): void {
  box(p, -21, -41, 24, 41, rust);
  box(p, -19, -39, 20, 21, cream);
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 4; j++) {
      const x = -17 + j * 4,
        y = -37 + i * 9;
      p(x, y, 3, 6, [teal, rust, pink, shade][(i + j) % 4] ?? teal);
      p(x, y + 2, 3, 1, cream);
      p(x, y + 6, 3, 1, ink);
    }
  p(-18, -16, 11, 4, ink);
  p(-4, -16, 4, 2, aqua);
  p(-17, -9, 15, 5, ink);
  const sleep = cycle(t / 4);
  const man = offset(p, 10, 0);
  person(man, shade, Math.min(4, sleep * 6));
  arm(man, -4, -21, -6, -12, shade);
  man(0, -21, 2, 6, pink);
  box(man, -11, -12, 9, 10, ink);
  if (sleep > 0.4) lettering(offset(man, 6, 0), "Z", -34 - 10 * sleep, 1.2, cream);
}

function tea(p: Paint, t: number): void {
  for (const x of [-16, -5, 9]) p(x, -16, 3, 16, ink);
  box(p, -19, -34, 5, 21, rust);
  box(p, -19, -17, 18, 5, gold);
  box(p, 1, -21, 15, 5, teal);
  const swipe = cycle(t / 3);
  line(p, -14, -20, -20, -24 + 3 * Math.sin(t * 4), 4, ink);
  oval(p, -10, -22, 7, 8, ink);
  oval(p, -10, -22, 5, 7, gold);
  oval(p, -8, -30, 8, 6, ink);
  for (const x of [-15, -5]) {
    p(x, -38, 4, 7, ink);
    p(x + 1, -36, 2, 5, pink);
  }
  oval(p, -8, -30, 7, 5, gold);
  for (const x of [-11, -5]) p(x, -31, 2, 2, ink);
  oval(p, -7, -28, 3, 2, cream);
  p(-8, -29, 2, 1, rust);
  const push = Math.min(1, Math.max(0, (swipe - 0.35) * 5));
  line(p, -5, -22, -1 + 10 * Math.sin(push * Math.PI), -23, 4, gold);
  const fall = Math.max(0, swipe - 0.55) / 0.45;
  const glass = offset(p, 6 + 12 * push, -28 + 20 * fall * fall);
  glass(-3, 0, 6, 7, cream);
  glass(-2, 1, 4, 5, rust);
  glass(-4, 6, 8, 1, aqua);
}

function pizza(p: Paint, t: number): void {
  box(p, -23, -12, 46, 12, shade);
  p(-21, -11, 42, 7, ink);
  const run = cycle(t / 3);
  const rat = offset(p, -9 + 19 * run, -16 + Math.max(0, run - 0.65) * 30);
  line(rat, -6, 0, -12, -3, 2, pink);
  oval(rat, 0, 0, 7, 5, ink);
  oval(rat, 0, 0, 6, 4, "#9387a2");
  oval(rat, 3, -4, 3, 3, pink);
  oval(rat, 3, -4, 1.6, 1.6, rust);
  rat(4, -2, 2, 2, ink);
  rat(4, -2, 1, 1, cream);
  rat(-5, -3, 4, 1, "#d1c5e1");
  rat(-1, 2, 5, 1, pink);
  for (let i = 0; i < 6; i++) rat(7 + i, -1 - i, 1.5, 2 + i * 2, gold);
  rat(13, -7, 2, 14, rust);
  rat(10, -2, 2, 2, rust);
  rat(11, 2, 2, 2, rust);
  for (let x = -19; x < 22; x += 5) p(x, -11, 2, 8, "#9190af");
  p(-21, -4, 42, 4, shade);
}

function influencer(p: Paint, t: number): void {
  const pose = Math.floor(cycle(t * 0.625) * 2);
  const star = offset(p, -9, 0);
  person(star, pink, pose);
  arm(star, -5, -21, -10, -32 + 17 * pose, pink);
  arm(star, 5, -21, 9, -16 - 12 * pose, pink);
  star(-4, -30, 10, 3, ink);
  star(-2, -30, 3, 1, aqua);
  stand(p, 10);
  for (let i = 0; i < 46; i++) {
    const a = (i * Math.PI) / 23;
    p(8 + Math.sin(a) * 10, -31 + 10 * Math.cos(a), 3, 3, pose ? cream : aqua);
  }
  box(p, 6, -36, 7, 12, shade);
  p(8, -34, 2, 2, aqua);
}

function canal(p: Paint, t: number): void {
  box(p, -24, -17, 48, 17, teal);
  const bike = offset(p, 0, Math.min(-8, -25 + cycle(t / 4) * 23));
  for (const x of [-13, 13]) wheel(bike, x, 0, 8);
  for (const x of [-13, 0]) line(bike, x, 0, -5, -12, 2, pink);
  line(bike, -13, 0, 0, 0, 2, pink);
  line(bike, 0, 0, 8, -11, 2, pink);
  line(bike, -5, -11, 8, -11, 2, pink);
  line(bike, 13, 0, 7, -16, 2, gold);
  bike(-10, -14, 9, 3, ink);
  bike(5, -17, 8, 2, ink);
  p(-23, -16, 46, 15, "#296f9fdd");
  for (let i = 0; i < 7; i++) p(-21 + i * 6, -16 + (i % 3) * 4 + Math.sin(t * 3 + i), 5, 1, aqua);
  for (let i = 0; i < 3; i++) oval(p, 12 + i * 3, -14 - 10 * cycle(t + i * 0.3), 1, 1, cream);
}
function column(p: Paint, t: number): void {
  box(p, -10, -44, 20, 42, cream);
  for (let i = -8; i < 10; i += 4) p(i, -40, 2, 37, "#bd8891");
  box(p, -15, -48, 30, 8, cream);
  box(p, -14, -6, 28, 6, cream);
  box(p, -12, -36, 24, 19, teal);
  p(-10, -34, 20, 10, ink);
  lettering(p, "ATM", -32, 1.3, aqua);
  p(-8, -22, 16, 3, ink);
  const len = cycle(t / 3) * 26;
  for (let i = 0; i < len; i++) {
    const x = -4 + Math.sin(i * 0.5 + t * 4) + Math.max(0, i - 18);
    p(x, Math.min(-2, i - 21), 9, 1.3, cream);
    if (i % 3 === 0) p(x + 1, Math.min(-2, i - 21), 6, 1, shade);
  }
}

function scooter(p: Paint, t: number): void {
  for (const x of [-13, 13]) wheel(p, x, -6, 6);
  line(p, -13, -8, 9, -8, 6, ink);
  line(p, -13, -8, 9, -8, 4, pink);
  line(p, 13, -6, 6, -24, 4, ink);
  line(p, 13, -6, 6, -24, 2, aqua);
  box(p, -20, -16, 22, 9, teal);
  p(2, -25, 9, 3, ink);
  oval(p, 10, -21, 3, 2, cream);
  for (let i = 0; i < 4; i++) {
    const x = -10 + Math.sin(t * 5) * i * 1.4;
    box(p, x - 9, -24 - i * 8, 18, 9, i % 2 ? rust : gold);
    p(x - 2, -23 - i * 8, 4, 7, cream);
    p(x + 4, -20 - i * 8, 3, 2, ink);
  }
}

function protest(p: Paint, t: number): void {
  person(p, teal);
  for (let y = -45; y < -34; y++) {
    const x = 10 + Math.sin(t * 5 + y * 0.5);
    p(x, y, 4, 1, "#545def");
    p(x + 4, y, 4, 1, cream);
    p(x + 8, y, 4, 1, pink);
  }
  p(9, -46, 2, 34, ink);
  const x = -14 + 3 * Math.sin(t * 5);
  line(p, -8, -22, x, -39, 6, ink);
  line(p, -8, -22, x, -39, 4, gold);
  for (let i = 0; i < 3; i++) p(x + ((i + 1) * (-8 - x)) / 4 - 1, -36 + i * 4, 3, 1, cream);
  arm(p, -4, -21, -9, -25, teal);
  arm(p, 5, -21, 10, -25, teal);
  box(p, -19, -13, 38, 8, rust);
  for (let i = -16; i < 16; i += 8) line(p, i, -7, i + 4, -11, 3, cream);
  for (const leg of [-15, 12]) p(leg, -6, 3, 6, ink);
}

function luxury(p: Paint, t: number): void {
  const flip = cycle(t / 3);
  billboard(p, cream);
  lettering(p, "LUXURY", -36, 1.2, cream);
  lettering(p, "FLATS", -29, 1, cream);
  lettering(p, flip < 0.5 ? "£2M" : "SOLD", -23, 1.3, flip < 0.5 ? gold : pink);
  if (Math.abs(flip - 0.5) < 0.08) p(-24, -24 + (flip - 0.42) * 50, 48, 3, shade);
}

function studio(p: Paint, t: number): void {
  box(p, -18, -43, 36, 43, rust);
  box(p, -16, -41, 32, 37, shade);
  for (const x of [-13, -4, 5]) box(p, x, -38, 9, 10, teal);
  box(p, -14, -18, 28, 13, cream);
  box(p, 1, -16, 10, 10, shade);
  p(-11, -23, 2, 6, aqua);
  p(-10, -23, 4, 2, aqua);
  const a = 1.57 * Math.min(1, Math.max(0, 0.5 + Math.sin(t * 2)));
  for (let i = 0; i < 24; i++) {
    const x = -12 + i * Math.cos(a),
      y = -11 - i * Math.sin(a);
    p(x - 2, y - 4, 6, 8, ink);
    p(x - 1, y - 3, 4, 6, i < 6 ? cream : pink);
  }
}

function crane(p: Paint, t: number): void {
  box(p, -23, -44, 6, 44, gold);
  box(p, -24, -48, 48, 6, gold);
  for (let i = 0; i < 6; i++) line(p, -20 + i * 7, -47, -17 + i * 7, -44, 1, rust);
  const h = Math.floor(cycle(t / 4) * 6);
  for (const x of [-15, 5]) {
    box(p, x, -6, 16, 6, shade);
    for (let i = 0; i < (x < 0 ? 6 : h); i++) {
      box(p, x, -11 - i * 5, 16, 6, teal);
      for (let j = 0; j < 3; j++) p(x + 2 + 4 * j, -9 - i * 5, 2, 2, cream);
    }
  }
  p(12, -43, 1, 28 - h * 5, ink);
  box(p, 5, -17 - h * 5, 16, 6, gold);
}

function surveillance(p: Paint, t: number): void {
  stand(p);
  const turn = Math.sin(1.6 * Math.min(3, 5 * cycle(t / 5))) * 7;
  box(p, -16, -35, 32, 16, shade);
  box(p, turn - 6, -34, 13, 14, teal);
  oval(p, turn, -27, 5, 5, ink);
  oval(p, turn, -27, 2, 2, pink);
  p(turn, -30, 2, 1, cream);
  for (let i = 0; i < 7; i++) {
    const x = -15 + i * 5;
    oval(p, x, -36, 4, 2 + (i % 3), cream);
    p(x, -35, 2, 4 + (i % 4) * 7 * cycle(t / 5), aqua);
    p(x, -45 + 40 * cycle(t * 0.45 + i * 0.37), 1.5, 1.5, cream);
  }
}

function magpie(p: Paint, t: number): void {
  stand(p);
  box(p, -14, -22, 28, 12, gold);
  lettering(p, "DUCK", -20, 1.5, ink);
  const a = cycle(t / 2);
  const bird = offset(p, Math.sin(a * 6.28) * 6, -35 + 10 * Math.sin(a * 3.14));
  for (const side of [-1, 1]) {
    const y = -7 + 6 * Math.sin(t * 10);
    for (let i = 0; i < 4; i++) line(bird, 0, 0, side * (15 - i * 2), y + i * 3, 3, ink);
    line(bird, side * 4, 0, side * 10, y * 0.6, 3, cream);
  }
  oval(bird, 0, 0, 5, 6, ink);
  bird(-3, -1, 6, 2, cream);
  bird(-1, 1, 2, 4, gold);
}

function football(p: Paint, t: number): void {
  const a = cycle(t / 1.3);
  const player = offset(p, -6, 0);
  person(player, gold, 0, 6 * Math.pow(2 * a - 1, 4));
  arm(player, -5, -21, -11, -17, teal);
  player(-5, -14, 10, 4, teal);
  lettering(player, "10", -21, 1, ink);
  const y = -14 - 100 * a * (1 - a);
  oval(p, 9, y, 6, 6, ink);
  oval(p, 9, y, 5, 5, cream);
  for (let i = 0; i < 3; i++)
    oval(p, 9 + Math.cos(t * 6 + i * 2) * 3, y + Math.sin(t * 6 + i * 2) * 3, 1.6, 1.6, ink);
}

function cleaner(p: Paint, t: number): void {
  const x = Math.sin(t * 2) * 6;
  const robot = offset(p, x - 6, 0);
  wheel(robot, -6, -5, 5);
  wheel(robot, 6, -5, 5);
  box(robot, -10, -19, 21, 14, teal);
  box(robot, -9, -30, 19, 14, cream);
  robot(-7, -27, 14, 7, ink);
  for (const u of [-2, 4]) robot(u, -25, 2, 3, aqua);
  robot(-1, -34, 2, 5, ink);
  oval(robot, 0, -34, 2, 2, pink);
  line(robot, 6, -14, 14, -4, 3, shade);
  for (let i = 0; i < 5; i++) robot(9 + i * 2, -5, 1.5, 4 + Math.sin(i + t * 12), gold);
  const leaf = offset(p, x + 15, -9 + 4 * Math.cos(t * 5));
  oval(leaf, 0, 0, 4, 3, "#a6e457");
  line(leaf, -4, 2, 3, -2, 1, teal);
}

function startup(p: Paint, t: number): void {
  burnBarrel(p, t);
  const a = cycle(t / 4);
  if (a > 0.6) return;
  const paper = offset(p, Math.sin(t * 6) * 7, -38 - a * 48);
  box(paper, -11, -7, 22, 14, cream);
  lettering(paper, "AI", -5, 0.9, ink);
  for (let i = 0; i < 5; i++) paper(-8 + i * 3, 4 - i, 2, i + 1, teal);
  paper(6, 2, 4, 4, gold);
}

function pyramid(p: Paint, x: number, y: number, h: number): void {
  for (let i = 1; i <= h; i++) {
    p(x - i, y - h + i, 2 * i, 1, ink);
    p(x - i + 0.5, y - h + i, i, 1, i % 3 ? gold : cream);
    p(x + 0.5, y - h + i, i - 0.5, 1, rust);
  }
}
function souvenirs(p: Paint, t: number): void {
  const vendor = offset(p, -9, 0);
  person(vendor, teal);
  box(vendor, -8, -36, 16, 5, cream);
  box(p, -21, -16, 42, 6, gold);
  for (const x of [-18, 15]) p(x, -12, 3, 12, ink);
  const lift = Math.min(1, Math.max(0, 0.5 + Math.sin(t * 2)));
  pyramid(p, 7, -17, 6);
  pyramid(p, 7, -17 - 8 * lift, 8);
  pyramid(p, 7, -17 - 18 * lift, 11);
  arm(vendor, 4, -20, 6, -20 - 12 * lift, teal);
}

export const localScenes: Record<City, RoadProp> = {
  Miami: prop(crypto, 46, 32, 1.95),
  Tokyo: prop(overtime, 46, 44, 2.2),
  Istanbul: prop(tea, 38, 46, 1.48),
  "New York": prop(pizza, 24, 46, 1.05),
  "Los Angeles": prop(influencer, 43, 46, 2.08),
  Amsterdam: prop(canal, 42, 48, 1.7),
  Athens: prop(column, 48, 30, 2.6),
  Bangkok: prop(scooter, 48, 48, 2.05),
  Paris: prop(protest, 46, 48, 2.2),
  London: prop(luxury, 44, 56, 2.6),
  "Hong Kong": prop(studio, 43, 36, 2.5),
  Shanghai: prop(crane, 48, 48, 3),
  Moscow: prop(surveillance, 46, 40, 2.8),
  Sydney: prop(magpie, 50, 46, 2.4),
  Rio: prop(football, 46, 40, 2.25),
  Singapore: prop(cleaner, 36, 50, 1.45),
  "San Francisco": prop(startup, 74, 42, 2.15),
  Cairo: prop(souvenirs, 46, 44, 2.25),
};
