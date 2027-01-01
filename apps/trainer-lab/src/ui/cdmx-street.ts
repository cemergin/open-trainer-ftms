import { jacaranda } from "./jacaranda";
import { taqueria } from "./taqueria";
import type { Paint } from "./road";
import { prop } from "./scene-scale";
import { lettering } from "./roadside-details";
import { glint, reflection } from "./roadside-motion";
import { person, arm } from "./street-people";
import {
  line,
  disk,
  box,
  ink,
  shade,
  cream,
  teal,
  pink,
  skin,
  gold,
  rust,
  offset,
  cycle,
  stamp,
} from "./street-ink";

function metro(p: Paint, t: number): void {
  box(p, -2.5, -45, 5, 45, "#666586");
  box(p, -6, -4, 12, 4, shade);
  box(p, -15, -58, 30, 28, ink);
  p(-14, -57, 28, 25, "#ff7123");
  for (const x of [-9, -2, 5]) {
    disk(p, x + 2, -47, 3.75, 5, cream);
    p(x - 1.75, -47, 7.5, 8, cream);
    disk(p, x + 2, -47, 1.5, 2.5, "#ff7123");
    p(x + 0.5, -47, 3, 9, "#ff7123");
  }
  reflection(p, -14, -57, 28, 25, t * 0.75);
  box(p, -14, -31, 28, 10, shade);
  lettering(p, "METRO", -29, 1.2, cream);
  glint(p, -12, -55, t);
}

export const cdmxProps = [
  prop(taqueria, 54, 52, 2.55, {
    inset: 3,
    base: 3,
    top: 18,
    depth: 1.1,
    shade: "#495875",
    trim: "#bcd0de",
  }),
  prop(metro, 58, 30, 3.35),
  prop(jacaranda, 70, 68, 5.75),
] as const;

const silver = "#d3dceb",
  blue = "#2863bd",
  navy = "#183567";
const featherMask = [
  ".......######.......",
  ".....##ssssww##.....",
  "....#sssswwwwss#....",
  "...#sswwwwwwsssh#...",
  "..#hswwwwwwsssssh#..",
  "..#hsswwwwsssssbh#..",
  ".#bhsswwsssshbbbsh#.",
  ".#bbhssssshbbbgssh#.",
  ".#sgbbhssbbbgssshh#.",
  ".#hsggbbbggssssshb#.",
  ".#hh####bhh####hhb#.",
  ".#hh#wk###h#kw#hhb#.",
  ".#shh###shhh##hhsh#.",
  "..#shhhswshhhhssh#..",
  "..#shhsswhhsssshb#..",
  "..#bhhsstttshhhbb#..",
  "..#bshhttttthhshb#..",
  "...#sshkkkktthsh#...",
  "...#hsshhtthsshb#...",
  "....#bhhsssshhb#....",
  ".....#bbbhhbbb#.....",
  "......########......",
];

function cape(p: Paint, t: number, lift: number): void {
  for (let i = 0; i < 36; i++) {
    const y = -24 + i * 0.5;
    const flutter = i * 0.075 * Math.sin(t * 3 - i * 0.13);
    const r = 4 + i * (0.22 + 0.05 * lift);
    p(-r + flutter, y, r * 2, 0.5, ink);
    p(-r + 1 + flutter, y, 2 * r - 2, 0.5, navy);
    for (const side of [-1, 1]) {
      p(side * (r - 3) + flutter, y, 1, 0.5, blue);
      p(side * (r - 1.5) + flutter, y, 0.5, 0.5, gold);
    }
  }
}

export function libre(p: Paint, t: number): void {
  const phase = cycle(t / 3),
    open = Math.min(1, Math.max(0, (phase - 0.38) * 5));
  const lift = Math.sin(Math.PI * open),
    gap = open * 7;
  cape(p, t, lift);
  person(p, navy);
  for (const side of [-1, 1]) {
    line(p, side * 2, -13, side * 3, -4, 3.25, silver);
    line(p, side * 2.5, -7, side * 3, -3, 3, blue);
    line(p, side * 2, -11, side * 3, -8, 0.7, blue);
    line(p, side * 4, -22, 0, -15, 2, blue);
    line(p, side * 4, -21, 0, -17, 0.65, cream);
  }
  box(p, -5, -15, 10, 3, gold);
  disk(p, 0, -13.5, 2.25, 1.75, ink);
  disk(p, 0, -13.5, 1.5, 1, gold);
  stamp(p, -5, -34.5 - lift * 0.5, featherMask, {
    "#": ink,
    b: blue,
    g: gold,
    s: silver,
    w: "#ffffff",
    h: "#8395bd",
    t: skin,
    k: "#75374a",
  });
  for (const side of [-1, 1]) {
    const x = side * (5 + gap);
    const y = -18 - 3 * lift - 2 * open;
    arm(p, side * 4, -21, x, y, silver);
    disk(p, x, y, 2, 2, navy);
    p(x - 1, y - 1.5, 2, 1, cream);
    const lock = offset(p, x, y);
    box(lock, side < 0 ? 0 : -5, -3, 5, 7, gold);
    lock(side < 0 ? 1 : -3, -6, 2, 4, ink);
    lock(side < 0 ? 1 : -5, -7, 4, 2, cream);
    lock(side < 0 ? 1 : -2, -5, 0.5, 2, silver);
    if (lift > 0.1) glint(p, side * (3 + gap), -27 - lift * 5, phase * 7);
  }
  if (open < 0.1) lettering(p, "$", -20, 1, ink);
  if (open > 0.8) lettering(p, "LIBRE", -43, 1.25, cream);
}

// A small procession of hot-air balloons drifting out of the valley.
export function balloons(p: Paint, t: number): void {
  for (let i = 0; i < 3; i++) {
    const x = -26 + t * 580 - i * 29,
      y = 22 + 16 * Math.sin(i * 2 + t * 5);
    const color = [pink, teal, gold][i] ?? gold;
    const r = 6 - i;
    disk(p, x, y, r, r + 1, ink);
    disk(p, x, y, r - 0.5, r + 0.5, color);
    disk(p, x, y, r * 0.56, r + 0.5, cream);
    disk(p, x, y, r * 0.25, r + 0.5, color);
    p(x - 1.5, y + r, 3, 1, ink);
    p(x - 1, y + r + 1, 0.5, 2, cream);
    p(x + 0.5, y + r + 1, 0.5, 2, cream);
    p(x - 1.5, y + r + 3, 3, 2, rust);
    p(x - 1, y + r + 3, 2, 0.5, skin);
  }
}
