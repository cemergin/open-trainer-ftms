import type { Paint } from "./road";
import {
  ink,
  shade,
  rust,
  cream,
  gold,
  pink,
  teal,
  aqua,
  line,
  offset,
  stamp,
  disk,
  cycle,
  box,
  stand,
} from "./street-ink";
import { lettering } from "./roadside-details";

const tabby = [
  "..##..................##..",
  "..#o##..............##o#..",
  "..#wrb##..........##brw#..",
  "..#wrrrb##########brrrw#..",
  "..#wrrbowwogoogowwobrrw#..",
  ".#gorbogoobgoogboogobrog#.",
  ".#gobowogobgoogbogowobog#.",
  ".#ggowwogoggoogogowwwogg#.",
  "#gbbogwwwgggwwgggwwwgobb#.",
  "#ggoobbbowggwwggwobbbogg#.",
  "#gbbo#ee#owwwwwwo#ee#obb#.",
  "#ggoo#e##gowwwwwg#e##oog#.",
  ".#bbo#e##goowwoog#e##obb#.",
  ".#gggo##goowwwwoog##ogg#..",
  "..#ogoowwwwwrrwwwwwoogo#..",
  "..#boowwwwwwbbwwwwwwoob#..",
  "...#bowwwwbbwwbbwwwwob#...",
  "....#bowwwwwwwwwwwwob#....",
  ".....##bowwwwwwwwob##.....",
  ".......###bbbbbb###.......",
];
const fur = { "#": ink, b: "#933942", o: "#e87333", g: gold, r: "#ff8791", w: cream, e: "#72ebbb" };

function cafe(p: Paint): void {
  for (const x of [-16, -5, 8]) {
    box(p, x, -16, 3, 16, rust);
    p(x + 0.7, -13, 0.5, 11, gold);
  }
  box(p, -19, -34, 4, 21, rust);
  for (let i = 0; i < 3; i++) p(-18, -31 + i * 4, 2, 0.75, gold);
  box(p, -19, -17, 19, 4, rust);
  box(p, -18, -19, 18, 4, teal);
  p(-17, -17, 14, 0.5, aqua);
  p(8, -19, 3, 4, ink);
  box(p, 0, -21, 17, 4, teal);
  disk(p, 8.5, -21, 8.5, 1.5, ink);
  disk(p, 8.5, -21, 8, 1, cream);
  for (let i = 0; i < 6; i++) p(1 + i * 2.5, -19.5, 1, 1, aqua);
  box(p, 4, -3, 11, 3, shade);
}
function teaGlass(p: Paint, t: number, swipe: number): void {
  const push = Math.min(1, Math.max(0, (swipe - 0.35) * 5));
  const fall = Math.max(0, swipe - 0.55) / 0.45;
  const glass = offset(p, 6 + 13 * push, -28 + 20 * fall * fall);
  disk(p, 6, -21, 4, 0.75, teal);
  disk(p, 6, -21, 3.5, 0.5, cream);
  for (let i = 0; i < 13; i++) {
    const x = i * fall * 0.32 - 2 * fall;
    const r = 2.25 - 0.72 * Math.sin((Math.PI * i) / 9);
    glass(x - r, i * 0.5, r * 2, 0.5, "#883246");
    glass(x - r + 0.4, i * 0.5, 2 * r - 0.8, 0.5, i < 3 ? "#a2e7ef" : "#da4a26");
    glass(x - r + 0.75, i * 0.5, 0.5, 0.5, i < 6 ? cream : gold);
  }
  glass(-2.25 - 2 * fall, 0, 4.5, 0.5, cream);
  glass(-2 + 2 * fall, 6.5, 4, 0.5, aqua);
  if (!push) for (let i = 0; i < 6; i++) glass(Math.sin(i + t * 5), -1 - i, 0.65, 0.8, "#fffdda90");
}
export function tea(p: Paint, t: number): void {
  cafe(p);
  const swipe = cycle(t / 3);
  line(p, -13, -18, -20, -19, 4, ink);
  const curl = -20 + Math.sin(t * 4);
  line(p, -20, -19, curl, -27, 3.5, ink);
  line(p, -20, -19, curl, -27, 2.5, gold);
  for (const y of [-26, -23, -20]) p(curl - 1, y, 2, 1, rust);
  disk(p, -10, -22, 7, 6.5, ink);
  disk(p, -10, -22, 6.25, 6, gold);
  for (let i = 0; i < 3; i++) line(p, -15, -24 + i * 2, -13 + i * 0.5, -23 + i * 2, 1, rust);
  disk(p, -7, -22, 3.5, 5.5, cream);
  disk(p, -10, -17.5, 3, 1.25, cream);
  const head = offset(p, -8, Math.max(0, swipe - 0.5) * 3);
  stamp(head, -6.5, -36.5, tabby, fur);
  for (const s of [-1, 1]) {
    line(head, 3 * s, -29, 8 * s, -29.5, 0.5, cream);
    line(head, 3 * s, -28.5, 7 * s, -27.5, 0.5, cream);
  }
  const reach = Math.sin(Math.min(1, Math.max(0, (swipe - 0.35) * 5)) * Math.PI);
  const paw = -3 + 10 * reach,
    y = -19 - 5 * reach,
    elbow = -4 + 3 * reach;
  for (const [width, color] of [
    [3.8, ink],
    [2.45, gold],
  ] as const) {
    line(p, -6, -23, elbow, -21.5, width, color);
    line(p, elbow, -21.5, paw, y, width, color);
  }
  line(p, elbow - 0.5, -22, elbow + 0.5, -21, 0.7, rust);
  disk(p, paw, y, 1.85, 1.65, ink);
  disk(p, paw, y, 1.5, 1.25, cream);
  teaGlass(p, t, swipe);
}

function slice(p: Paint): void {
  for (let i = 0; i < 10; i++) {
    p(i * 0.5, -i * 0.45, 0.5, 1 + i * 0.9, "#8b3640");
    p(i * 0.5, -i * 0.45 + 0.5, 0.5, 0.6 + i * 0.75, "#ffce53");
  }
  line(p, 5, -4.5, 5, 4.5, 2, rust);
  line(p, 5, -4.25, 5, 4.25, 1, gold);
  for (const y of [-2.25, 0.75]) disk(p, 3.5, y, 0.85, 0.85, "#da4033");
  p(1.5, 1.5, 0.6, 2, cream);
  p(4.5, -3.5, 0.5, 6, "#fff3cc99");
}

export function pizza(p: Paint, t: number): void {
  box(p, -23, -12, 46, 12, "#536485");
  p(-21, -11, 42, 7, ink);
  for (let i = 0; i < 8; i++) p(-19 + i * 5, -10, 2, 5, "#283049");
  const run = cycle(t / 3);
  const rat = offset(
    p,
    -7 + 16 * run,
    -15.5 + Math.max(0, run - 0.65) * 37 + Math.sin(t * 19) * 0.45,
  );
  for (let i = 0; i < 17; i++)
    rat(-6 - i * 0.5, -1 + Math.sin(t * 6 + i * 0.27) * 1.5 - i * 0.17, 0.85, 1, pink);
  for (const x of [-4, 3]) line(rat, x, 1, x + 2 * Math.sin(t * 20 + x), 3.5, 1.35, "#e09296");
  disk(rat, -1, -1, 6.5, 4.25, ink);
  disk(rat, -1, -1, 5.75, 3.5, "#76698b");
  disk(rat, -2, -2.5, 4, 1.75, "#a799b2");
  disk(rat, 0, 0.75, 4.5, 1.25, "#b6a7b5");
  for (let i = 0; i < 7; i++) rat(-5 + i * 0.75, -3 + Math.sin(i * 4) * 0.75, 1, 0.5, "#dec3bb");
  stamp(
    rat,
    1,
    -7,
    [
      "..####.........",
      ".#ssss#........",
      "#spppps#.......",
      "#sprrps##......",
      "#sprpsssss#....",
      ".#psswwssss#...",
      "..#swwwwws#s#..",
      "..#swwww###ss#.",
      "..#sssss#w#sss#",
      "...#sssss#ssspp",
      "....#sssswwwwp.",
      ".....#wwww###..",
      "......####.....",
    ],
    { "#": ink, s: "#92849e", p: "#fa8698", r: rust, w: "#f3d9c5" },
  );
  line(rat, 6, -2, 10, -3.5, 0.5, cream);
  slice(offset(rat, 7.5, -1));
  for (let x = -19; x < 22; x += 5) {
    p(x, -11, 1.75, 8, "#586285");
    p(x, -11, 0.5, 7, "#bbb6be");
    p(x, -10, 1.5, 0.6, "#f3cdc2");
  }
  p(-21, -4, 42, 3, shade);
  p(-21, -4, 42, 0.5, "#b6a6b4");
  for (const x of [-22, 20]) for (const y of [-10, -3]) p(x, y, 1.5, 1, cream);
}

export function magpie(p: Paint, t: number): void {
  stand(p);
  box(p, -14, -22, 28, 12, gold);
  p(-12, -20, 24, 0.5, cream);
  lettering(p, "DUCK", -19.5, 1.5, ink);
  for (const x of [-13, 12]) p(x, -17, 1, 1, shade);
  const a = cycle(t / 2);
  const bird = offset(p, Math.sin(a * 6.28) * 5, -35 + 10 * Math.sin(a * 3.14));
  for (const side of [-1, 1]) {
    const y = -5 + 6 * Math.sin(t * 10);
    for (let i = 0; i < 6; i++) {
      const tip = side * (17 - i * 1.45),
        v = y + i * 1.65;
      line(bird, side * 3, -1, tip, v, 2.2, ink);
      line(bird, side * 4, -1, tip, v - 0.6, 0.6, "#515579");
    }
    line(bird, side * 3, 0, side * 10, y * 0.6, 4, cream);
    line(bird, side * 4, -1, side * 12, y * 0.8 - 1, 1.3, "#aab3d3");
    line(bird, side * 4, -2, side * 11, y * 0.7 - 2, 0.7, cream);
  }
  disk(bird, 0, -1, 4.75, 6, ink);
  disk(bird, 0, -3, 3.5, 2.25, "#383456");
  for (const x of [-2.5, 1.5]) {
    bird(x, -1.5, 1, 1, pink);
    bird(x, -1.5, 0.5, 0.5, cream);
  }
  for (let i = 0; i < 5; i++)
    bird(-1.5 + i * 0.25, i * 0.75, 3 - i * 0.5, 0.75, i < 2 ? cream : "#9d99aa");
}

export function pigeon(p: Paint, t: number, fly: boolean): void {
  const y = fly ? -23 + Math.sin(t * 9) * 4 : -6;
  const x = fly ? Math.sin(t * 4) * 6 : 0;
  const bird = offset(p, x, y);
  if (fly) for (let i = 0; i < 3; i++) bird(-18, -3 + i * 3, 6 + i, 0.5, cream);
  else
    for (const foot of [-3, 2]) {
      bird(foot, 3, 1, 3, pink);
      bird(foot - 0.5, 5.5, 3, 0.5, pink);
    }
  line(bird, -4, 0, -13, -2, 3, ink);
  disk(bird, 0, 0, 8.5, 5, ink);
  disk(bird, 0, 0, 7.8, 4.4, "#9187ad");
  disk(bird, 4, 0.5, 3.5, 3.5, "#c4b2c9");
  const head = offset(bird, 6 + (fly ? 0 : Math.sin(t * 6)), -6);
  disk(head, 0, 0, 3.7, 5, ink);
  disk(head, 0, 1, 3, 4, teal);
  disk(head, 0.25, -1, 3, 3, "#475075");
  head(-2, 2, 4, 1, aqua);
  head(-2, 3.5, 3, 1, "#b771c0");
  disk(head, 1.25, -1.5, 1, 1, gold);
  head(1, -2, 0.5, 1, ink);
  head(3, -1, 2.5, 1.5, cream);
  head(4, 0.25, 2, 1, gold);
  const tip = fly ? 10 * Math.sin(t * 16) : 1;
  for (let i = 0; i < 4; i++) {
    line(bird, -1, -1, -11 + i, tip + i * 1.25, 2.3, ink);
    line(bird, -1, -1, -11 + i, tip + i * 1.25, 0.9, "#716788");
  }
  line(bird, -1, -1, -6, tip * 0.6, 4, "#bab5ca");
  line(bird, -3, -2, -7, tip * 0.6 - 1, 0.8, cream);
}
