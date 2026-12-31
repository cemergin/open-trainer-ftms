import type { City } from "./circuit-map";

type Paint = (x: number, y: number, w: number, h: number, c: string) => void;
type Prop = (p: Paint) => void;
const ink = "#171331",
  plum = "#492153",
  violet = "#7852a3",
  cream = "#fff3ca",
  gold = "#ffbd53",
  pink = "#ff509c",
  blush = "#ffb6c6",
  red = "#d23960",
  mint = "#6afde2",
  jade = "#108c91",
  leaf = "#224263";

// Stepped corners keep small silhouettes readable as they approach the rider.
function oval(p: Paint, x: number, y: number, w: number, h: number, c: string): void {
  p(x - w, y - h * 0.5, w * 2, h, c);
  p(x - w * 0.75, y - h * 0.8, w * 1.5, h * 1.6, c);
  p(x - w * 0.5, y - h, w, h * 2, c);
}
function post(p: Paint, h: number): void {
  p(-4, -3, 8, 3, ink);
  p(-2, -h, 4, h, ink);
  p(-1, -h, 1, h - 4, violet);
  p(-3, -8, 6, 2, ink);
}
function palm(p: Paint): void {
  for (let i = 0; i < 14; i++) {
    const x = Math.sin(i * 0.3) * 3 - 1.5;
    p(x, -i * 3.5 - 4, 4, 4, ink);
    p(x, -i * 3.5 - 4, 1, 3, red);
  }
  for (const d of [-1, 1])
    for (let j = 0; j < 4; j++) {
      const x = d * (j * 4 + 2);
      p(x - 3, -51 + j * 3, 6, 6, leaf);
      p(x - 3, -51 + j * 3, 5, 2, jade);
      p(x - 3, -52 - j * 2, 6, 5, ink);
      p(x - 3, -53 - j * 2, 5, 1, jade);
      p(x * 0.6 - 2, -52 - j * 4, 4, 6, leaf);
      p(x * 0.6 - 2, -52 - j * 4, 1, 5, mint);
    }
  p(-18, -54, 4, 4, ink);
  p(14, -54, 4, 4, ink);
  p(-4, -48, 6, 4, ink);
  p(1, -46, 3, 3, gold);
}
function lifeguard(p: Paint): void {
  for (const x of [-11, 7]) p(x, -16, 4, 16, plum);
  p(-14, -34, 28, 21, pink);
  p(-14, -34, 28, 3, cream);
  p(-11, -31, 22, 9, ink);
  p(-10, -30, 17, 4, jade);
  p(-5, -30, 2, 8, cream);
  p(4, -30, 2, 8, cream);
  p(-18, -36, 36, 3, ink);
  p(-15, -39, 30, 3, mint);
  p(-18, -14, 36, 3, ink);
  p(-18, -15, 36, 1, cream);
  p(-12, -21, 13, 5, cream);
  p(-11, -20, 10, 2, mint);
  p(4, -22, 3, 8, red);
  p(1, -19, 9, 2, red);
  p(-9, -53, 1.5, 15, ink);
  p(-8, -53, 14, 6, red);
  p(6, -52, 5, 4, red);
  for (const x of [-5, 1]) p(x, -13, 2, 13, mint);
  for (let i = 0; i < 3; i++) p(-5, -10 + i * 4, 8, 1, cream);
}
function lantern(p: Paint): void {
  post(p, 62);
  p(-12, -61, 24, 3, ink);
  p(-8, -55, 16, 35, ink);
  oval(p, 0, -38, 13, 17, red);
  oval(p, 0, -38, 9, 17, pink);
  for (let y = -52; y < -21; y += 4) p(-10, y, 20, 1, "#712240");
  // Sakura crest, inset into the ribbed paper lantern.
  for (const [x, y] of [
    [0, -44],
    [-6, -40],
    [6, -40],
    [-4, -34],
    [4, -34],
  ] as const)
    oval(p, x, y, 3, 3, cream);
  oval(p, 0, -38, 2.5, 2.5, gold);
  p(-6, -58, 12, 4, ink);
  p(-7, -22, 14, 2, gold);
}
function lightbox(p: Paint, c: string): void {
  post(p, 58);
  p(-16, -56, 32, 36, ink);
  p(-14, -54, 28, 32, c);
  p(-13, -53, 26, 30, plum);
  for (const x of [-11, 9]) for (const y of [-51, -27]) p(x, y, 2, 2, cream);
}
function ramen(p: Paint): void {
  lightbox(p, mint);
  for (let i = 0; i < 4; i++) {
    p(-11 + i * 2, -37 + i * 2, 22 - 4 * i, 2, pink);
    p(3 + i, -42 - i * 2, 1.5, 3, gold);
    p(6 + i, -42 - i * 2, 1.5, 3, gold);
  }
  p(-11, -38, 22, 2, cream);
  p(-5, -30, 10, 2, cream);
  for (const x of [-7, -2]) {
    p(x, -45, 2, 5, mint);
    p(x + 2, -49, 2, 5, mint);
  }
}
function star(p: Paint): void {
  lightbox(p, gold);
  for (const [y, w] of [
    [-49, 1],
    [-46, 3],
    [-43, 4],
    [-41, 11],
    [-39, 9],
    [-37, 7],
    [-35, 6],
  ] as const)
    p(-w, y, w * 2, 3, pink);
  for (const d of [-1, 1])
    for (let i = 0; i < 4; i++) p((3 + i) * d - 2, -34 + i * 1.5, 4, 2, pink);
  p(-2, -43, 4, 7, cream);
  p(-4, -41, 8, 3, cream);
}
function mosaicLamp(p: Paint): void {
  post(p, 62);
  p(-14, -60, 28, 2, gold);
  for (const x of [-10, 10]) {
    p(x, -59, 1, 12, ink);
    p(x - 3, -50, 7, 22, ink);
    oval(p, x, -39, 7, 9, plum);
    oval(p, x, -39, 6, 7, gold);
    for (let i = 0; i < 4; i++) p(x - 4 + i, -41 + i, 9 - i * 2, 1.5, i % 2 ? pink : mint);
    p(x, -32, 1, 7, gold);
  }
  oval(p, 0, -62, 3, 3, gold);
}
function traffic(p: Paint): void {
  post(p, 62);
  p(-9, -58, 18, 39, gold);
  p(-7, -57, 14, 37, ink);
  for (const [y, c] of [
    [-50, "#993b4f"],
    [-39, "#955930"],
    [-28, mint],
  ] as const) {
    oval(p, 0, y, 4, 4, c);
    p(-6, y - 6, 12, 1, plum);
  }
  p(-16, -62, 32, 6, jade);
  p(-14, -60, 20, 1, cream);
  p(8, -61, 5, 3, cream);
}
function taxi(p: Paint): void {
  p(-14, -10, 6, 10, ink);
  p(8, -10, 6, 10, ink);
  p(-17, -15, 34, 11, gold);
  p(-13, -23, 26, 10, gold);
  p(-11, -22, 22, 8, ink);
  p(-9, -21, 10, 3, jade);
  p(-6, -27, 12, 4, ink);
  p(-5, -26, 10, 2, cream);
  for (let i = 0; i < 10; i++) p(i * 3 - 15, -14 + (i % 2), 2, 1.5, ink);
  for (const x of [-15, 9]) p(x, -11, 6, 4, cream);
  p(-7, -10, 14, 5, ink);
  p(-3, -8, 6, 2, cream);
  p(-18, -6, 36, 2, plum);
}
function stall(p: Paint, c: string): void {
  for (const x of [-14, 11]) p(x, -35, 3, 34, ink);
  p(-16, -16, 32, 12, plum);
  p(-15, -15, 30, 9, c);
  p(-17, -17, 34, 3, ink);
  p(-16, -35, 32, 7, cream);
  p(-13, -38, 26, 3, ink);
  for (let i = 0; i < 6; i++) {
    p(-16 + i * 5.5, -35, 5, 8, i % 2 ? cream : c);
    p(-15 + i * 5.5, -27, 3, 1, i % 2 ? cream : c);
  }
}
function simit(p: Paint): void {
  stall(p, red);
  for (const x of [-10, 9]) {
    oval(p, x, -5, 5, 5, ink);
    oval(p, x, -5, 2, 2, gold);
  }
  for (const x of [-8, 0, 8]) {
    oval(p, x, -21, 3.5, 3.5, gold);
    oval(p, x, -21, 1.5, 1.5, plum);
    p(x - 1, -24, 2, 1, cream);
  }
  p(-11, -12, 22, 2, gold);
  p(-7, -38, 14, 2, gold);
}
function tulips(p: Paint): void {
  stall(p, jade);
  for (let i = 0; i < 10; i++) {
    const x = -14 + 3 * i,
      y = -21 - (i % 3) * 2;
    p(x, y, 1, -17 - y, mint);
    p(x - 1, y, 3, 3, i % 3 ? pink : gold);
    p(x - 1, y - 1, 1, 2, cream);
    p(x + 1, y - 1, 1, 2, blush);
  }
  for (let i = 0; i < 6; i++) p(-13 + 5 * i, -13, 2, 6, leaf);
}
function mill(p: Paint): void {
  for (let i = 0; i < 7; i++) p(-7 - i, -35 + i * 5, 14 + 2 * i, 5, i % 2 ? plum : ink);
  p(-12, -37, 24, 5, red);
  p(-7, -41, 14, 5, ink);
  p(-15, -17, 30, 2, cream);
  p(-4, -11, 8, 11, gold);
  for (const d of [-1, 1])
    for (let j = 0; j < 7; j++) {
      p(d * 2 * j - 1, -37 + j * 3, 2, 4, ink);
      p(-d * 2 * j - 1, -37 - j * 3, 2, 4, ink);
      if (j >= 3) {
        p(d * 2 * j + 1, -37 + j * 3, 4, 3, cream);
        p(-d * 2 * j - 5, -37 - j * 3, 4, 3, cream);
      }
    }
  oval(p, 0, -36, 4, 4, gold);
}
function cypress(p: Paint): void {
  post(p, 33);
  for (let i = 0; i < 12; i++) {
    const w = 1 + Math.min(i, 6, 14 - i);
    p(-w, -62 + i * 4.5, w * 2, 5, leaf);
    p(-w, -62 + i * 4.5, 2, 5, jade);
    p(w - 2, -62 + i * 4.5, 2, 5, ink);
  }
  p(-10, -8, 20, 8, cream);
  p(-12, -10, 24, 3, violet);
}
function amphora(p: Paint): void {
  p(-9, -4, 18, 4, ink);
  for (const x of [-12, 12]) {
    oval(p, x, -23, 5, 8, gold);
    oval(p, x, -23, 3, 6, ink);
  }
  p(-6, -36, 12, 16, red);
  p(-9, -37, 18, 4, gold);
  oval(p, 0, -17, 11, 14, red);
  oval(p, 0, -17, 9, 12, gold);
  p(-10, -22, 20, 10, ink);
  for (let j = 0; j < 3; j++) {
    p(-9 + 6 * j, -20, 4, 2, gold);
    p(-7 + 6 * j, -18, 2, 4, gold);
  }
}
function fruit(p: Paint): void {
  stall(p, pink);
  for (let i = 0; i < 3; i++) {
    const x = -9 + i * 9;
    oval(p, x, -20, 4, 4, i % 2 ? mint : gold);
    p(x - 1, -26, 2, 4, jade);
    p(x - 3, -25, 6, 1, leaf);
  }
  p(-10, -13, 20, 5, plum);
  p(-7, -11, 14, 1, gold);
}
function shrine(p: Paint): void {
  post(p, 27);
  p(-11, -37, 22, 19, red);
  p(-7, -34, 14, 13, plum);
  p(-14, -20, 28, 3, gold);
  oval(p, 0, -27, 4, 5, gold);
  oval(p, 0, -30, 2, 2, cream);
  for (let i = 0; i < 5; i++) {
    const w = 3 + i * 3;
    p(-w, -53 + i * 4, 2 * w, 4, red);
    p(-w, -53 + i * 4, 2 * w, 1, gold);
    if (i > 2) for (const d of [-1, 1]) p(w * d - 1, -56 + i * 4, 2, 5, gold);
  }
  p(-1, -62, 2, 10, gold);
}
function bistro(p: Paint): void {
  stall(p, red);
  p(-11, -35, 22, 7, plum);
  p(-4, -24, 8, 6, cream);
  p(4, -23, 3, 3, cream);
  p(-6, -18, 12, 1, gold);
  p(-12, -13, 24, 6, ink);
  p(-10, -11, 20, 2, cream);
  for (let i = 0; i < 5; i++) p(-6 + i * 3, -32 + (i % 2), 2, 2, gold);
}
function gasLight(p: Paint): void {
  post(p, 51);
  for (const x of [-11, 8]) {
    p(x, -42, 3, 10, ink);
    p(Math.min(x, 0), -34, 11, 2, ink);
    p(x - 4, -56, 11, 15, ink);
    p(x - 3, -55, 9, 13, gold);
    p(x - 1, -54, 5, 11, cream);
    p(x, -55, 1, 14, plum);
    p(x - 5, -58, 13, 3, ink);
    p(x - 2, -61, 7, 3, ink);
    p(x, -64, 2, 4, gold);
  }
}
const props: Partial<Record<City, readonly [Prop, Prop]>> = {
  Miami: [palm, lifeguard],
  Tokyo: [ramen, lantern],
  Istanbul: [mosaicLamp, simit],
  "New York": [traffic, taxi],
  "Los Angeles": [star, palm],
  Amsterdam: [mill, tulips],
  Athens: [cypress, amphora],
  Bangkok: [shrine, fruit],
  Paris: [gasLight, bistro],
};

export function drawWestProp(p: Paint, city: City, index: number, side: number): void {
  const pair = props[city];
  if (!pair) return;
  const variant = (index + (side > 0 ? 1 : 0)) % 2 === 0 ? 0 : 1;
  pair[variant](p);
}
