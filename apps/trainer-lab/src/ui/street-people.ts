import type { Paint } from "./road";
import { cream, ink, shade, skin, rust, gold, line, disk, offset, stamp } from "./street-ink";

const portrait = [
  ".....######.....",
  "...##hhhhhh##...",
  "..#hhlllhhhh##..",
  ".#hlhhh###hhh##.",
  ".#hhh####hh###h#",
  "#hh#####hhh#hh##",
  "#h#####httss#tt#",
  "######httsssss#.",
  "#####htsswwwws#.",
  "#####tssstbbbtt#",
  "##tt#tsssss##ss#",
  "#tssttsssssw#ss#",
  "#tbtstsssstttsw#",
  "##ttbtssstsssss#",
  ".##bbtssssssst#.",
  "..##bbtssssbtb#.",
  "...##bbtssstts#.",
  "....#tbbtssssb#.",
  "....#ttbbbbbb#..",
  "....#tttst###...",
];
const colors = {
  "#": ink,
  h: "#403056",
  l: "#825773",
  t: "#e3785e",
  s: skin,
  w: "#ffe0aa",
  b: "#91435a",
};
const bronze = { ...colors, t: "#a44b45", s: "#df8654", w: "#ffbc77", b: "#6c3342" };

export function arm(p: Paint, x: number, y: number, u: number, v: number, c: string): void {
  const elbow = x + (u - x) * 0.57 + Math.sign(x) * 1.4;
  const mid = (y + v) / 2 + 1.5;
  for (const [width, tone] of [
    [4, ink],
    [2.8, c],
    [1.1, "#130e345c"],
  ] as const) {
    line(p, x, y, elbow, mid, width, tone);
    line(p, elbow, mid, u, v, width - 0.5, tone);
  }
  line(p, x - 0.6, y - 0.8, elbow - 0.7, mid - 0.6, 0.65, "#fff5c9aa");
  line(p, elbow - 0.6, mid - 0.25, u - 0.5, v - 0.25, 0.55, "#ffe9c38f");
  disk(p, u, v, 1.8, 1.8, ink);
  disk(p, u, v, 1.25, 1.25, skin);
  p(u - 1, v - 1, 1.5, 0.5, cream);
  p(u - 0.5, v + 0.5, 1.5, 0.5, rust);
  p(u - 1.5, v - 0.25, 1, 1, skin);
}
function legs(p: Paint, kick: number, sports: boolean): void {
  for (const side of [-1, 1]) {
    const lift = side > 0 ? kick : 0;
    const knee = side * 2.4 + lift * 0.78,
      ankle = side * 3 + lift;
    const y = -2.4 - lift;
    const k = -7.5 - lift * 0.84;
    line(p, side * 1.8, -13, knee, k, 4.7, ink);
    line(p, knee, k, ankle, y, 3.9, ink);
    line(p, side * 1.8, -13, knee, k, 3.35, sports ? bronze.s : shade);
    line(p, knee, k, ankle, y, 2.55, sports ? cream : "#353657");
    line(p, side * 1.8 - 1, -13, knee - 1, k, 0.75, sports ? skin : "#857397");
    line(p, knee - 0.8, k, ankle - 0.8, y, 0.6, sports ? "#fffcde" : "#716b95");
    if (sports) line(p, knee, k + 1, ankle, y, 1, "#52afa2");
    const shoe = offset(p, ankle, y);
    shoe(-2, -0.6, 4, 2.7, ink);
    shoe(0, 0.15, 3.5, 2, ink);
    shoe(-1.75, 1, 5, 0.65, cream);
    shoe(-0.75, -0.45, 2, 0.9, sports ? "#ff6452" : "#a99ab8");
  }
}

function jacket(p: Paint, c: string): void {
  for (let i = 0; i < 24; i++) {
    const y = -24 + i * 0.5,
      r = 4.45 + Math.sin(i * 0.26) * 0.55 - Math.max(0, 4 - i) * 0.55;
    p(-r, y, r * 2, 0.5, ink);
    p(-r + 0.6, y, r * 2 - 1.2, 0.5, c);
    p(-r + 0.75, y, 0.8, 0.5, "#fff9cd72");
    p(r - 2.3, y, 1.75, 0.5, "#2613316e");
  }
  line(p, -3, -16, 1, -15, 0.7, "#fff1b95e");
  line(p, -2.5, -14.5, 2, -15, 0.65, "#28103f69");
  p(-4, -13, 8, 1, ink);
  p(0.5, -13, 1.5, 0.75, "#cab697");
}
export function person(p: Paint, c: string, nod = 0, kick = 0): void {
  legs(p, kick, c === gold);
  jacket(p, c);
  p(-2, -26, 4, 3, ink);
  p(-1.5, -25, 3, 2, rust);
  line(p, -2.5, -23.5, 0.5, -21.5, 1, cream);
  line(p, 0.5, -21.5, 2.5, -23.5, 1, cream);
  const face = offset(p, nod * 0.65, nod * 0.75);
  stamp(face, -4, -33.5, portrait, c === gold ? bronze : colors);
  if (nod > 2.5) {
    face(1, -28.5, 2, 1, skin);
    face(1.25, -28, 1.5, 0.5, ink);
  }
}
