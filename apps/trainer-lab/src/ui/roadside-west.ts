import type { City } from "./circuit-map";

import { prop, type RoadProp } from "./scene-scale";
import type { Paint } from "./road";
import { lanternGlass, lettering, lifeRing, oval } from "./roadside-details";
import { glint, lampGlow, reflection, tassel } from "./roadside-motion";
import { palm } from "./palm";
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

function post(p: Paint, h: number): void {
  p(-4, -3, 8, 3, ink);
  p(-2, -h, 4, h, ink);
  p(-1, -h, 1, h - 4, violet);
  p(-3, -8, 6, 2, ink);
  p(-3, -8, 6, 0.66, gold);
  p(-3, -3, 6, 0.6, violet);
  p(-1.4, -7, 0.75, 4, blush);
}
function lifeguard(p: Paint, time: number): void {
  // Receding side wall, cross-braced timber piles and a shaded deck.
  for (const x of [-12, 6, 13]) {
    p(x, -15, 2.55, 15, ink);
    p(x, -14, 0.77, 12, "#bc5b75");
    p(x - 0.5, -2.2, 3.55, 2.2, plum);
  }
  for (let i = 0; i < 12; i++) {
    p(-11 + i * 1.5, -12 + i * 0.85, 2, 1.28, plum);
    p(6 - i * 1.5, -12 + i * 0.8, 2, 1.28, plum);
  }
  p(9, -34, 7, 20, plum);
  p(11, -30, 4, 8, ink);
  p(12, -29, 2, 6, jade);
  p(-14, -34, 24, 21, pink);
  for (let j = 0; j < 5; j++) {
    p(-14, -23 + j * 2, 24, 0.48, blush);
    p(10, -23 + j * 2, 6, 0.6, violet);
  }
  p(-14, -34, 24, 3, cream);
  p(-12, -31, 21, 9, ink);
  for (const x of [-11, -4, 3]) {
    p(x, -30, 5.6, 6.6, jade);
    p(x, -30, 5.6, 2, leaf);
    reflection(p, x, -30, 5.6, 6, time * 1.3 + x * 0.16);
    p(x - 1, -31, 1, 9, cream);
    for (let j = 0; j < 4; j++) p(x + j, -26 - j, 1.44, 1, mint);
  }
  p(-15, -23, 26, 1, cream);
  p(-18, -36, 36, 3, ink);
  p(-14, -34, 24, 2, "#80366b9c");
  p(-17, -37, 34, 1, mint);
  for (let i = 0; i < 5; i++) {
    p(-16 + 1.4 * i, -38 - i, 32 - 2.8 * i, 1, jade);
    p(-16 + 1.4 * i, -38 - i, 18 - i, 1, mint);
    p(-14 + 1.4 * i, -38 - i, 1.4, 1, cream);
  }
  // Raised roof ribs, shaded eaves and a tiny station badge.
  for (let j = 0; j < 5; j++) {
    for (let rib = -2; rib <= 2; rib++) p(rib * (4.8 - j * 0.52), -38 - j, 0.55, 1, "#19516d91");
    p(10.5, -22 + j * 1.8, 4.8, 0.48, "#ff7bab75");
  }
  p(-10, -22, 5.6, 3.4, cream);
  p(-8, -21.8, 1.5, 3, red);
  p(-9.1, -21, 3.7, 1.3, red);
  p(9, -31, 1.2, 12, cream);
  p(14.8, -33, 1.2, 18, "#22144176");
  p(-17, -36, 33, 0.65, violet);
  for (const x of [-14, -7, 0, 7, 14]) p(x, -35, 0.86, 0.86, blush);
  p(-18, -14, 36, 3, ink);
  p(-18, -15, 36, 1, cream);
  p(-17, -13, 33, 0.65, violet);
  for (let x = -16; x <= 16; x += 4) p(x, -18.7, 0.85, 4, ink);
  p(-17, -19, 34, 1.25, cream);
  // Life preserver on the railing.
  lifeRing(p, 5, -18, 0.405);
  p(-9, -53, 1.5, 15, ink);
  for (let i = 0; i < 17; i++) {
    const y = -53 + Math.sin(time * 3 - i * 0.44) * i * 0.084;
    const fold = Math.cos(time * 3 - i * 0.44);
    p(-8 + i, y, 1, i < 13 ? 5 : 4, fold > 0.5 ? pink : red);
    p(-8 + i, y + (i < 13 ? 4 : 3), 1, 1, "#68174675");
    p(-8 + i, y, 1, 0.64, blush);
  }
  for (const x of [-8, -2]) {
    p(x - 1, -13, 2, 13, ink);
    p(x, -13, 0.74, 13, mint);
  }
  for (let j = 0; j < 4; j++) p(-8, -11 + j * 3, 6, 1, cream);
}
function lantern(p: Paint, time: number): void {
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
  for (let i = 0; i < 8; i++) {
    const w = 12 - Math.abs(3.5 - i) * 1.2;
    p(-w, -51.5 + i * 4, w * 2, 0.52, "#ffe3b888");
    p(w - 1.2, -51.5 + i * 4, 2, 2.7, "#7f16446e");
  }
  p(-6, -58, 12, 4, ink);
  p(-6, -56.5, 12, 0.7, gold);
  p(-4, -55.5, 4, 0.5, cream);
  p(-6, -21, 12, 1, ink);
  for (const x of [-5, 4]) {
    p(x, -18, 1.5, 2, red);
    tassel(p, x + 0.7, -16, time * 2.5 + x * 0.14);
  }
  p(-7, -22, 14, 2, gold);
  for (const x of [-4, 3]) p(x, -20, 1.2, 4, gold);
  p(-12, -46, 0.86, 12, blush);
  p(-8, -50, 1.4, 5, cream);
  lampGlow(p, 0, -38, time * 2);
}
function lightbox(p: Paint, c: string): void {
  post(p, 58);
  p(-16, -56, 32, 36, ink);
  p(-14, -54, 28, 32, c);
  p(-13, -53, 26, 30, plum);
  p(-15, -55, 1, 29, cream);
  p(-13, -55, 17, 0.85, cream);
  p(12, -53, 1, 30, violet);
  p(-11, -20, 22, 1, c);
  for (let i = 0; i < 10; i++) {
    p(-13 + i, -42 - i, 1, 4, "#ffcae21a");
    p(3 + i, -27 - i, 1, 2, "#f796c71c");
  }
  p(-15, -22, 30, 0.7, violet);
  for (const x of [-6, 4]) p(x, -19, 2, 2, plum);
  for (const x of [-11, 9]) for (const y of [-51, -27]) p(x, y, 2, 2, cream);
}
function ramen(p: Paint, time: number): void {
  lightbox(p, mint);
  for (let i = 0; i < 4; i++) {
    const w = 11 - 2 * i,
      y = -37 + 2 * i;
    p(-w, y, w * 2, 2, red);
    p(-w, y, w * 1.45, 2, pink);
    p(-w + 1, y, 1.5, 2, blush);
    p(3 + i, -42 - i * 2, 1.5, 3, gold);
    p(6 + i, -42 - i * 2, 1.5, 3, gold);
  }
  p(-11, -38, 22, 2, cream);
  p(-5, -30, 10, 2, cream);
  p(-7, -35, 2, 1, blush);
  p(-5, -34, 1.5, 1, blush);
  oval(p, 0, -38.5, 10, 1.6, "#9c4247");
  for (let i = 0; i < 6; i++) p(-9 + i * 1.5, -39 + (i % 2) * 0.55, 1.5, 0.85, gold);
  oval(p, 2, -39.5, 2.5, 2.4, cream);
  oval(p, 2, -39.5, 1.35, 1.35, "#ff9929");
  p(-10, -37.8, 20, 0.85, cream);
  for (let i = -6; i <= 6; i += 3) p(i, -35.8, 1.45, 1.45, cream);
  glint(p, 5, -37, time * 2);
  for (const x of [-7, -2]) {
    for (let i = 0; i < 10; i++)
      p(x + Math.sin(i * 0.61 + time * 2) * 1.32, -40 - i, 1.55, 1.18, mint);
  }
}
function star(p: Paint, time: number): void {
  lightbox(p, gold);
  // Five points with a light and dark facet either side of each ridge.
  for (let ray = 0; ray < 5; ray++) {
    const a = ray * Math.PI * 0.4,
      dx = Math.sin(a),
      dy = -Math.cos(a);
    for (let i = 0; i < 11; i++) {
      const w = Math.min(i * 0.8, (11 - i) * 0.53);
      for (let j = -Math.floor(w); j <= w; j++) {
        p(
          dx * i - dy * j - 0.8,
          -39 + dy * i + dx * j - 0.8,
          1.6,
          1.6,
          j < 0 ? pink : j === 0 ? gold : red,
        );
      }
    }
  }
  oval(p, 0, -39, 2, 2, cream);
  glint(p, -3, -41, time * 2.6);
  for (let i = 0; i < 9; i++) {
    const x = i * 3 - 12;
    const bright = Math.cos(time * 2 - i * 0.7) > 0.3;
    for (const y of [-54, -23]) p(x - 0.7, y - 0.35, 1.4, 1.4, bright ? cream : red);
    for (const side of [-14, 13]) p(side - 0.3, x - 39, 1.5, 1.5, bright ? cream : red);
  }
}
function mosaicLamp(p: Paint, time: number): void {
  post(p, 62);
  p(-14, -60, 28, 2, ink);
  p(-14, -60, 28, 0.8, gold);
  for (const x of [-10, 10]) {
    for (let i = 0; i < 5; i++) {
      p(x - 0.7, -58 + i * 2, 1.4, 2, plum);
      p(x - 1, -58 + i * 2, 2, 0.85, gold);
    }
    oval(p, x, -39, 7, 8.6, plum);
    for (let i = -3; i <= 3; i++) {
      const h = 7 - Math.floor(i * i * 0.5);
      p(x + 1.75 * i - 0.85, -39 - h, 1.7, h * 2, i < 0 ? jade : violet);
      for (let row = -1; row <= 1; row++) {
        const y = -39 + row * 4 + (Math.abs(i) % 2) * 1.6;
        if (Math.abs(y + 39) > h - 0.5) continue;
        p(x + 1.75 * i - 0.87, y - 0.6, 1.74, 1.2, row ? pink : gold);
        p(x + 1.75 * i - 0.45, y - 1.3, 0.9, 2.6, row ? blush : cream);
      }
    }
    for (const d of [-1, 1]) {
      p(x - 4, -40 + d * 7, 8, 2, plum);
      p(x - 3.5, -39.8 + d * 7, 7, 0.8, gold);
      p(x - 2, -40 + d * 9, 4, 2, gold);
    }
    p(x - 0.55, -30, 1.1, 5, plum);
    oval(p, x, -26, 1.6, 2, gold);
    p(x - 0.75, -27, 0.7, 1.5, cream);
    const phase = time * 1.7 + x * 0.13;
    glint(p, x - 1.75, -41.4, phase);
    glint(p, x + 1.75, -37.4, phase + Math.PI);
    lampGlow(p, x, -39, phase);
  }
  oval(p, 0, -62, 3, 3, gold);
  oval(p, -0.8, -63, 1.1, 1, cream);
}
function traffic(p: Paint, time: number): void {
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
    p(-5, y - 5, 10, 0.7, violet);
    p(-5, y - 4.5, 0.75, 3, plum);
    p(4.25, y - 4.5, 0.75, 3, plum);
    p(-2.7, y - 2.6, 1.4, 1.3, "#ffecd7a6");
    p(-1.5, y + 2.62, 3, 0.7, "#38172f68");
    for (let j = -2; j < 3; j++) p(-3, y + j * 1.16, 6, 0.35, "#20133344");
  }
  // Keep the signal green, with a slight bloom on the lens.
  const bloom = 5.2 + 0.9 * Math.sin(time * 2.3);
  p(-bloom, -28 - bloom, 2 * bloom, 2 * bloom, "#66ffd831");
  glint(p, -2, -30, time * 1.6);
  p(-8.6, -56, 0.7, 36, cream);
  p(7.5, -56, 1.5, 36, "#a34a47");
  p(-16, -62, 32, 6, jade);
  p(-16, -62, 32, 0.65, mint);
  p(-16, -57, 32, 1, leaf);
  lettering(p, "5 AV", -61.4, 0.76, cream);
  for (const x of [-14, 13]) p(x, -60, 1, 1, mint);
}
function taxi(p: Paint, time: number): void {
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
  p(-10, -16, 20, 0.75, cream);
  p(2, -21, 7, 3, violet);
  for (let j = 0; j < 4; j++) p(3 + j, -19 - j, 1.5, 1, blush);
  p(-7, -10, 14, 5, ink);
  p(-3, -8, 6, 2, cream);
  p(-18, -6, 36, 2, plum);
  p(-17, -6, 34, 0.65, cream);
  p(-16, -5, 32, 0.54, violet);
  for (const side of [-1, 1]) {
    const x = side * 12;
    p(x - 3.4, -11.7, 6.8, 5.2, "#ad4952");
    p(x - 3, -11.3, 6, 4.3, ink);
    p(x - 2.4, -10.7, 4.8, 2.94, cream);
    p(x - 1.45, -10.2, 2.8, 1.36, "#ffffff");
    p(x - 2, -7.6, 4, 0.54, gold);
    p(x - 1.6, -3.5, 0.7, 3, violet);
    p(side * 15 - 2, -17.5, 4, 2.2, ink);
    p(side * 15 - 2, -17.5, 4, 0.66, gold);
    for (let i = 0; i < 4; i++) p(side * (10 + i * 0.6) - 0.5, -22 + i, 1, 1, cream);
    for (let j = 0; j < 3; j++) p(side * 4.72 - 1.58, -9.5 + j, 3.16, 0.5, violet);
  }
  p(-5.5, -26.6, 11, 3.2, cream);
  lettering(p, "TAXI", -26.4, 0.55, ink);
  for (let i = 0; i < 4; i++) p(-9 + i, -19 - i, 1.5, 1, mint);
  p(-12, -15.5, 24, 0.75, "#d66b42");
  reflection(p, -9, -21, 18, 5, time * 1.42);
  p(-1, -21, 1, 5, ink);
  for (const x of [-12, 12]) glint(p, x, -9, time * 1.9 + x * 0.09);
}
function stall(p: Paint, c: string, time: number): void {
  for (const x of [-14, 11]) p(x, -35, 3, 34, ink);
  p(-16, -16, 32, 12, plum);
  p(-15, -15, 30, 9, c);
  p(-17, -17, 34, 3, ink);
  p(-16, -35, 32, 7, cream);
  p(-15, -26, 30, 2, "#29113677");
  p(-15, -15, 30, 1, cream);
  for (const x of [-14, 12]) p(x, -25, 0.85, 8, gold);
  p(-13, -41, 26, 6, ink);
  p(10, -34, 6, 27, "#391c4b80");
  for (let i = 0; i < 6; i++) {
    const w = 12 + i * 0.8;
    p(-w, -41 + i, w * 2, 1, i < 2 ? plum : c);
    for (let j = 0; j < 3; j++) p(-w + (j * w * 2) / 3, -41 + i, w / 3, 1, cream);
  }
  for (let i = 0; i < 6; i++) {
    const hem = 0.95 * Math.sin(time * 2.8 - i * 0.86) + 0.36 * Math.sin(time * 4 + i);
    p(-16 + i * 5.5, -35, 5, 8 + hem, i % 2 ? cream : c);
    p(-15 + i * 5.5, -27 + hem, 3, 1, i % 2 ? cream : c);
    p(-16 + i * 5.5, -34, 4.8, 1.2, "#fff2c589");
    p(-16 + i * 5.5, -30, 5, 2.7 + hem, "#3c175347");
    p(-15 + i * 5.5, -14, 1, 8, "#4a165477");
    p(-16 + i * 5.5, -35, 0.66, 7 + hem, "#64164668");
    p(-15.3 + i * 5.5, -28 + hem, 3.6, 0.7, "#32164067");
    p(-14 + i * 5.5, -13, 0.72, 0.72, cream);
  }
  p(-15, -17.5, 30, 0.7, cream);
  p(-15, -16.5, 30, 2.4, "#23102e66");
  p(-16, -6, 32, 0.7, gold);
  for (const x of [-14, 11]) {
    p(x, -26, 2.8, 3, "#17133177");
    p(x, -2, 3, 2, ink);
    p(x, -2, 3, 0.55, gold);
  }
}
function simit(p: Paint, time: number): void {
  stall(p, red, time);
  p(-11, -12, 22, 2, gold);
  p(-7, -38, 14, 2, gold);
  for (const x of [-10, 10]) {
    oval(p, x, -5, 5, 5, ink);
    oval(p, x, -5, 3.8, 3.8, violet);
    oval(p, x, -5, 3.1, 3.1, ink);
    for (let i = -3; i <= 3; i++) {
      p(x + i - 0.4, -5 + i, 0.8, 0.85, blush);
      p(x + i - 0.4, -5 - i, 0.8, 0.85, blush);
    }
    oval(p, x, -5, 1.45, 1.45, gold);
  }
  p(-12, -25, 24, 7, plum);
  for (const x of [-8, 0, 8]) {
    oval(p, x, -21, 3.7, 3.65, "#b8472b");
    oval(p, x, -21.5, 3.5, 3.1, gold);
    oval(p, x, -21, 1.8, 1.75, "#992c33");
    oval(p, x, -21, 1.35, 1.25, ink);
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      p(x + 2.6 * Math.cos(a) - 0.4, -21.6 + 2.35 * Math.sin(a), 0.85, 0.58, i % 3 ? cream : red);
    }
  }
  reflection(p, -12, -25, 24, 7, time * 1.1);
  p(-6, -13, 12, 5, plum);
  lettering(p, "SIMIT", -12.1, 0.6, cream);
}
function tulips(p: Paint, time: number): void {
  stall(p, jade, time);
  for (let i = 0; i < 10; i++) {
    const x = -13.5 + 3 * i + 0.71 * Math.sin(time * 2.5 - i * 0.48),
      y = -21.8 - (i % 3) * 1.8;
    p(x, y, 0.65, -17 - y, mint);
    p(x - 1.25, y + 2, 1.25, 2.4, leaf);
    p(x + 0.5, y + 2.7, 1.3, 1.65, jade);
    p(x - 1.3, y, 2.6, 2.3, i % 3 ? red : "#ec7246");
    p(x - 1.3, y - 0.9, 1.1, 2.2, i % 3 ? blush : cream);
    p(x, y - 0.55, 1.25, 2.4, i % 3 ? pink : gold);
    p(x - 0.6, y + 1.8, 1.2, 0.55, red);
  }
  for (const x of [-10, 0, 10]) {
    p(x - 3.8, -19, 7.6, 2, leaf);
    p(x - 3.8, -19, 7.6, 0.65, mint);
    p(x - 3, -13, 6, 6, leaf);
    p(x - 2.4, -12.5, 4.8, 4.8, ink);
    p(x - 1.7, -11.5, 3.4, 1.7, pink);
    p(x - 0.35, -10, 0.7, 1.7, mint);
  }
}
function mill(p: Paint, t: number): void {
  for (let i = 0; i < 7; i++) p(-7 - i, -35 + i * 5, 14 + 2 * i, 5, i % 2 ? plum : ink);
  p(-12, -37, 24, 5, red);
  p(-7, -41, 14, 5, ink);
  p(-15, -17, 30, 2, cream);
  p(-4, -11, 8, 11, gold);
  p(-3, -10, 6, 10, plum);
  p(-2, -10, 0.68, 10, cream);
  p(1, -6, 1.2, 1.2, gold);
  for (let i = 0; i < 7; i++) {
    const x = -7 - i,
      y = -35 + i * 5;
    p(x, y, 2, 5, violet);
    p(x, y, 9 + i, 1, "#ffa68e66");
    p(-x - 4, y, 4, 5, "#12132b87");
  }
  for (let i = -14; i <= 14; i += 4) p(i, -21, 0.8, 5, cream);
  p(-15, -21, 30, 0.9, cream);
  for (const x of [-8, 6]) {
    p(x, -25, 3, 5, ink);
    p(x + 0.5, -24, 1.8, 3, mint);
    p(x, -23, 3, 0.66, plum);
  }
  for (let i = 0; i < 4; i++) {
    const a = t * 0.48 + (i * Math.PI) / 2;
    const dx = Math.cos(a),
      dy = Math.sin(a);
    for (let r = 1; r < 17; r += 0.75) {
      const x = dx * r,
        y = -36 + dy * r;
      p(x - 1, y - 1, 2, 2, ink);
      if (r < 5) continue;
      for (let v = 1; v <= 3; v++)
        p(x - dy * v - 0.64, y + dx * v - 0.64, 1.28, 1.28, v === 3 ? gold : cream);
    }
  }
  oval(p, 0, -36, 2.55, 2.55, gold);
  p(-1, -37, 2, 2, ink);
}
function cypress(p: Paint, time: number): void {
  post(p, 33);
  for (let i = 0; i < 12; i++) {
    const sway =
      (1 - i / 11) ** 2 * (1.75 * Math.sin(time * 1.7 - i * 0.16) + 0.4 * Math.sin(time * 3.1));
    const w = 1 + Math.min(i, 6, 14 - i);
    p(sway - w, -62 + i * 4.5, w * 2, 5, leaf);
    p(sway - w, -62 + i * 4.5, 2, 5, jade);
    p(sway + w - 2, -62 + i * 4.5, 2, 5, ink);
    const y = -61 + i * 4.5;
    for (let j = 0; j < 3; j++) {
      const x = sway + (j - 1) * w * 0.64 + Math.sin(i + j);
      p(x - 0.5, y + 0.7 * j, 0.9, 2.4, j < 2 ? jade : ink);
      p(x - 1.1, y + 1.3 + 0.7 * j, 1.2, 0.85, j === 0 ? mint : leaf);
    }
    p(sway - w + 0.35, y, 0.78, 2.6, mint);
    p(sway - w + 1.5, y + 1, 1.2, 1.8, jade);
    p(sway + w - 2.5, y + 1, 1.2, 1.5, ink);
    p(sway - 0.45, y + 1, 0.88, 2.4, i % 2 ? jade : ink);
  }
  p(-10, -8, 20, 8, cream);
  p(-12, -10, 24, 3, violet);
  p(-12, -10, 24, 0.68, cream);
  p(5, -7, 5, 7, blush);
  for (let i = -8; i < 9; i += 4) p(i, -5, 1, 4, violet);
  p(-10, -1, 20, 1, plum);
}
function amphora(p: Paint, time: number): void {
  p(-9, -4, 18, 4, ink);
  p(-8, -3, 16, 0.7, gold);
  for (const x of [-12, 12]) {
    oval(p, x, -23, 5, 8, "#a44241");
    oval(p, x - 0.25, -23.6, 4.6, 7.5, gold);
    oval(p, x, -23, 3, 6, ink);
    p(x - 3.9, -26, 0.75, 5, cream);
  }
  p(-6, -36, 12, 13, red);
  p(-4, -36, 6.5, 13, "#eb7a3f");
  p(-4, -33, 1, 5, cream);
  oval(p, 0, -35, 9, 2, gold);
  oval(p, 0, -35.4, 7.4, 1, ink);
  p(-6, -31, 12, 1, ink);
  for (let i = -13; i <= 13; i++) {
    const w = 11.5 * Math.sqrt(1 - (i / 14) ** 2);
    p(-w, -17 + i, w * 2, 1, "#9e3243");
    p(-w + 0.65, -17 + i, w * 1.65, 1, "#e76a39");
    p(-w * 0.75, -17 + i, w, 1, gold);
    p(w * (-0.54 + Math.sin(time * 1.1) * 0.23), -17 + i, 1.2, 1, "#fff199a3");
  }
  p(-10.8, -21.5, 21.6, 9, ink);
  for (const y of [-23, -12]) p(-10, y, 20, 0.65, plum);
  for (const x of [-9, -3, 3]) {
    p(x, -20, 5, 1, gold);
    p(x, -19, 1, 5, gold);
    p(x + 4, -19, 1, 3, gold);
    p(x + 2, -17, 2, 1, gold);
    p(x, -15, 6, 1, gold);
  }
  p(-5, -6, 10, 1, ink);
  glint(p, -5, -34, time * 1.45);
}
function fruit(p: Paint, time: number): void {
  stall(p, pink, time);
  // Pineapple crown and diamond rind.
  for (let i = -2; i <= 2; i++)
    p(
      -10 + i * 1.1 + 0.68 * Math.sin(time * 2.4 + i * 0.42),
      -27 + Math.abs(i),
      1.15,
      5,
      i % 2 ? jade : mint,
    );
  oval(p, -9.5, -20.7, 3.7, 4, gold);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      const x = -12 + j * 1.8 + (i % 2),
        y = -23 + i * 1.5;
      p(x, y, 1, 0.8, "#d76035");
      p(x + 0.2, y + 0.75, 0.6, 0.5, cream);
    }
  // Watermelon wedge and mangoes.
  for (let i = 0; i < 6; i++) {
    const w = 5 - i * 0.55;
    p(-w, -23 + i, w * 2, 1, jade);
    p(-w + 0.7, -23 + i, w * 2 - 1.4, 1, mint);
    if (i < 4) p(-w + 1.2, -23 + i, w * 2 - 2.4, 1, red);
  }
  for (let x = -2; x <= 2; x += 2) p(x, -22 + Math.abs(x) * 0.4, 0.6, 1, ink);
  for (const x of [6, 10, 8, 12]) {
    const y = x % 4 === 0 ? -22.8 : -19.5;
    oval(p, x, y, 2.35, 2.25, "#ea613b");
    oval(p, x - 0.55, y - 0.45, 1.7, 1.7, gold);
    p(x - 1.5, y - 1.4, 1, 0.8, cream);
    p(x, y - 2.5, 2.4, 0.85, jade);
  }
  for (const x of [-10, 0, 10]) {
    p(x - 4, -13, 8, 6, plum);
    for (let i = 0; i < 3; i++) p(x - 3.5, -12.5 + i * 2, 7, 1.25, "#bc594b");
    p(x - 3, -12, 0.65, 4, gold);
    p(x + 2, -12, 0.65, 4, gold);
  }
}
function shrine(p: Paint, time: number): void {
  post(p, 27);
  p(-11, -37, 22, 19, red);
  p(-8, -34, 16, 15, plum);
  oval(p, 0, -27, 5.65, 6.3, "#a83743");
  oval(p, 0, -27, 4.75, 5.65, ink);
  oval(p, 0, -24, 3.5, 3.8, gold);
  oval(p, 0, -29, 2.5, 2.5, gold);
  p(-1, -30, 1, 2, cream);
  p(-4, -23, 8, 2, gold);
  for (const d of [-1, 1]) {
    const x = d * 9;
    p(x - 1.5, -34, 3, 14, gold);
    p(x - 1, -34, 0.7, 14, cream);
    p(x + 0.5, -34, 0.85, 14, "#c15334");
    for (const y of [-34, -32, -23, -21]) p(x - 2, y, 4, 1, red);
    for (let i = 0; i < 4; i++)
      oval(p, d * (5 + i * 1.7), -20.8 - (i % 2), 1.1, 1.4, i % 2 ? pink : cream);
  }
  for (const y of [-20, -17, -14]) {
    const w = -y - 6;
    p(-w, y, 2 * w, 3, plum);
    p(-w, y, 2 * w, 1, gold);
    p(-w, y, 1.4 * w, 0.55, cream);
    for (let x = 2 - w; x < w; x += 3) p(x, y + 1, 1.4, 1.3, red);
  }
  for (const d of [-1, 1]) {
    const phase = time * 3.1 + d;
    const x = d * 5.8;
    p(x - 0.72, -25, 1.44, 3, cream);
    p(x - 0.8, -27, 1.6, 2.6, gold);
    p(x - 0.43 + 0.46 * Math.sin(phase), -28, 0.86, 2.1 + 0.4 * Math.sin(phase * 1.7), cream);
    lampGlow(p, x, -26, phase);
  }
  p(-1, -62, 2, 12, gold);
  glint(p, 0, -58, time * 1.6);
  p(-0.75, -62, 0.65, 10, cream);
  for (const y of [-58, -55]) oval(p, 0, y, 1.8, 1.2, gold);
  for (let tier = 0; tier < 3; tier++) {
    const y = -54 + tier * 6;
    for (let i = 0; i < 7; i++) {
      const w = 1 + tier * 3.5 + i;
      p(-w, y + i, 2 * w, 1, red);
      p(0, y + i, w, 1, "#9d2144");
      for (let x = 1 - w; x < w; x += 3) p(x, y + i, 1, 0.65, "#ff8153");
      p(-w, y + i, 1.5, 1, cream);
      p(w - 1.5, y + i, 1.5, 1, gold);
    }
    const edge = 8 + tier * 3.5;
    p(-edge, y + 6, 2 * edge, 1.3, gold);
    p(-edge, y + 7, 2 * edge, 0.7, plum);
    for (const d of [-1, 1])
      for (let j = 0; j < 4; j++) {
        p(d * (edge - 2 + j * 0.76) - 0.65, y + 5 - j, 1.3, 2, gold);
      }
  }
}
function bistro(p: Paint, time: number): void {
  stall(p, red, time);
  p(-11, -35, 22, 7, plum);
  lettering(p, "CAFE", -34, 1, gold);
  for (const x of [-10, 9]) p(x, -32, 1, 1, cream);
  for (let i = 0; i < 5; i++) p(Math.sin(time * 2 + i) - 0.5, -24 - i, 1, 1, "#fff3caad");
  oval(p, 4, -21, 2.7, 2.2, cream);
  oval(p, 4, -21, 1.65, 1.2, plum);
  oval(p, -0.5, -21, 4.5, 3, cream);
  oval(p, -0.5, -23, 4.5, 1, blush);
  oval(p, -0.5, -23, 3.5, 0.75, plum);
  p(2, -22, 1.5, 3, blush);
  p(-6, -18, 12, 1, gold);
  p(-12, -13, 24, 6, ink);
  for (let i = 0; i < 3; i++) {
    p(-10, -12 + i * 1.6, 11 - i * 1.5, 0.67, cream);
    p(6, -12 + i * 1.6, 3, 0.67, gold);
  }
}
function gasLight(p: Paint, time: number): void {
  post(p, 51);
  for (const d of [-1, 1]) {
    const x = d * 9.5;
    lanternGlass(p, x, -56.5, 0.92);
    lampGlow(p, x, -49.5, time * 2.6 + d);
    p(x - 1, -42, 2, 6, ink);
    for (let i = 0; i < 9; i++) {
      p(d * (i + 1) - 1, -33 - i * i * 0.08, 2, 2, ink);
      p(d * (i + 1) - 0.5, -33 - i * i * 0.08, 1, 0.65, violet);
    }
    oval(p, d * 5.5, -37, 2.5, 2.6, ink);
    oval(p, d * 5.5, -37, 1.25, 1.25, gold);
    p(x - 2, -41, 4, 0.9, gold);
  }
  oval(p, 0, -51, 1.85, 2, gold);
  for (const y of [-46, -30, -12]) {
    p(-3, y, 6, 1.8, ink);
    p(-2.5, y, 5, 0.67, gold);
  }
}
const props: Partial<Record<City, readonly [RoadProp, RoadProp]>> = {
  Miami: [
    prop(palm, 67, 40, 5.4),
    prop(lifeguard, 54, 36, 3.25, {
      inset: 2,
      base: 14,
      top: 34,
      depth: 1.8,
      shade: plum,
      trim: jade,
    }),
  ],
  Tokyo: [
    prop(ramen, 58, 32, 2.04, { inset: 0, base: 20, top: 56, depth: 0.42, shade: ink, trim: mint }),
    prop(lantern, 62, 26, 2.36),
  ],
  Istanbul: [
    prop(mosaicLamp, 65, 34, 2.55),
    prop(simit, 41, 34, 2.04, { inset: 2, base: 4, top: 16, depth: 1.15, shade: plum, trim: red }),
  ],
  "New York": [
    prop(traffic, 62, 32, 3.18),
    prop(taxi, 27, 36, 1.49, { inset: 1, base: 4, top: 15, depth: 2.2, shade: plum, trim: gold }),
  ],
  "Los Angeles": [
    prop(star, 58, 32, 2.2, { inset: 0, base: 20, top: 56, depth: 0.45, shade: ink, trim: gold }),
    prop(palm, 67, 40, 5.8),
  ],
  Amsterdam: [
    prop(mill, 54, 38, 3.4),
    prop(tulips, 41, 34, 2.12, { inset: 2, base: 4, top: 16, depth: 1.22, shade: ink, trim: jade }),
  ],
  Athens: [prop(cypress, 62, 24, 4.4), prop(amphora, 37, 34, 1.22)],
  Bangkok: [
    prop(shrine, 62, 32, 2.85),
    prop(fruit, 41, 34, 2.1, { inset: 2, base: 4, top: 16, depth: 1.1, shade: plum, trim: pink }),
  ],
  Paris: [
    prop(gasLight, 64, 32, 3.4),
    prop(bistro, 41, 34, 2.34, {
      inset: 2,
      base: 4,
      top: 16,
      depth: 1.35,
      shade: plum,
      trim: gold,
    }),
  ],
};

export function westProp(city: City, index: number, side: number): RoadProp | undefined {
  return props[city]?.[(index + (side > 0 ? 1 : 0)) % 2 === 0 ? 0 : 1];
}
