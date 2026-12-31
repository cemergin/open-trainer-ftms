import { highRise, ridge, type Paint } from "./landmarks";

const ink = "#151336",
  pearl = "#fff6bf",
  gold = "#ffb842",
  mint = "#46fff1",
  rose = "#ff5c9a",
  brick = "#bb345a";

function disk(p: Paint, x: number, y: number, r: number, color: string): void {
  for (let dy = -r; dy <= r; dy += 0.5) {
    const w = Math.sqrt(r * r - dy * dy);
    p(x - w, y + dy, 2 * w + 0.5, 0.5, color);
  }
}

function pitchedRoof(p: Paint, x: number, y: number, w: number, h: number, color: string): void {
  for (let i = 0; i <= h; i += 0.5) {
    const width = (i * w) / h;
    p(x - width, y + i, 2 * width + 0.5, 0.5, color);
    p(x - width, y + i, 0.75, 0.5, pearl);
  }
}

function eiffel(p: Paint): void {
  const x = 135;
  p(x, 6, 1, 13, ink);
  p(x, 5, 1, 2, pearl);
  for (let y = 13; y < 78; y += 0.5) {
    const w = 1.5 + Math.pow((y - 13) / 65, 2.6) * 29;
    for (const side of [1, -1]) {
      const a = x + side * w;
      p(a - 2, y, 4.5, 0.5, ink);
      p(a + side, y, 1, 0.5, gold);
      if (y < 61) p(x + side * w * ((y % 9) / 4.5 - 1), y, 1.5, 0.5, ink);
      if (y % 3 === 0) p(a - 1, y, 1, 1, pearl);
    }
  }
  for (const [y, w] of [
    [15, 3],
    [44, 9],
    [60, 18],
  ] as const) {
    p(x - w, y, w * 2, 3, ink);
    p(x - w, y, w * 2, 1, gold);
    for (let dx = 1; dx < w * 2; dx += 2) p(x - w + dx, y + 1.5, 0.5, 1, pearl);
  }
  for (let dx = -21; dx <= 21; dx += 0.5) {
    const h = 3 + 10 * (dx / 21) ** 2;
    p(x + dx, 62, 0.5, h, ink);
    p(x + dx, 62 + h, 0.5, 0.5, gold);
  }
}

export function paris(p: Paint): void {
  for (let i = 0; i < 20; i++) {
    const x = i * 24;
    if (x > 70 && x < 190) continue;
    const y = 54 + Math.round(4 * Math.sin(i * 6.9));
    highRise(p, x, y, 24, gold);
    p(x, y, 24, 2, pearl);
    for (let j = 0; j < 6; j++) p(x + j / 2, y - j - 1, 24 - j, 1, "#40335b");
    p(x + 4, y - 10, 3, 7, ink);
    for (let k = 0; k < 4; k++) p(x + 4 + 5 * k, y - 4, 2, 3, k % 3 ? gold : pearl);
  }
  eiffel(p);
  // Dome and colonnade of Les Invalides.
  disk(p, 358, 44, 13, gold);
  for (let i = -10; i <= 10; i += 4) p(358 + i, 35 + Math.abs(i) * 0.4, 1, 10, pearl);
  p(357.5, 18, 1, 15, gold);
  p(355, 21, 6, 1, pearl);
  p(355, 26, 6, 6, ink);
  highRise(p, 342, 43, 32, pearl);
  p(322, 58, 72, 20, ink);
  pitchedRoof(p, 358, 49, 37, 9, "#db7155");
  p(320, 58, 76, 2, pearl);
  for (let i = 0; i < 12; i++) p(324 + i * 6, 60, 2, 14, gold);
  p(0, 75, 480, 3, ink);
}

function bridgeTower(p: Paint, x: number): void {
  highRise(p, x - 11, 40, 22, gold);
  pitchedRoof(p, x, 21, 12, 18, "#274c7f");
  for (const dx of [-10, 10]) {
    p(x + dx - 2, 34, 5, 44, ink);
    p(x + dx - 2, 35, 1, 43, pearl);
    pitchedRoof(p, x + dx, 25, 4, 10, ink);
  }
  p(x - 13, 39, 27, 2, gold);
  p(x - 4, 65, 9, 13, "#615393");
  disk(p, x, 65, 4, "#615393");
}

export function london(p: Paint): void {
  for (let i = 0; i < 95; i += 0.5) {
    const y = 39 + 26 * Math.sqrt(i / 95);
    for (const x of [96 - i, 203 + i]) {
      p(x, y, 0.5, 2, mint);
      if (x % 5 === 0) p(x, y + 2, 0.5, 66 - y, ink);
    }
  }
  p(0, 67, 480, 5, ink);
  p(0, 67, 480, 1, mint);
  p(96, 38, 110, 5, ink);
  p(96, 38, 110, 1, pearl);
  for (let x = 96; x < 200; x += 3) p(x, 40, 2, 1, mint);
  bridgeTower(p, 96);
  bridgeTower(p, 203);
  for (let x = 286; x < 480; x += 13) {
    highRise(p, x, 54, 13, gold);
    for (const dx of [0, 6, 12]) pitchedRoof(p, x + dx, 45, 2, 9, ink);
  }
  // Elizabeth Tower and the hands of its clock.
  highRise(p, 353, 33, 24, gold);
  pitchedRoof(p, 365, 10, 11, 22, ink);
  p(365, 5, 0.5, 14, pearl);
  for (const y of [25, 30, 51, 73]) p(352, y, 26, 1, gold);
  disk(p, 365, 42, 8.5, gold);
  disk(p, 365, 42, 7, pearl);
  p(365, 36, 1, 7, ink);
  p(361, 42, 5, 1, ink);
  for (let i = 0; i < 12; i++)
    p(365 + 6 * Math.sin((i * Math.PI) / 6), 42 + 6 * Math.cos((i * Math.PI) / 6), 1, 1, ink);
}

function harbor(p: Paint, accent: string): void {
  for (let i = 0; i < 34; i++) {
    const x = i * 15;
    const y = 31 + Math.round(10 * Math.sin(i * 7) + 27 * Math.max(0, 1 - Math.abs(x - 240) / 132));
    highRise(p, x, y, 14, i % 2 ? mint : accent);
    if (i % 3 === 0) p(x + 4, y - 6, 0.5, 6, pearl);
  }
}
function quay(p: Paint): void {
  for (let i = 0; i < 36; i++) highRise(p, i * 14, 65 + ((i * 5) % 9), 13, i % 3 ? rose : mint);
  p(0, 77, 480, 1, pearl);
}

export function hongKong(p: Paint): void {
  ridge(
    p,
    480,
    "#193969",
    (x) => 37 + 14 * Math.cos(x / 51) + 3 * Math.cos(x / 8) + Math.cos(x / 1.8),
  );
  harbor(p, rose);
  // Triangular truss outlines and antennae above Victoria Harbour.
  highRise(p, 104, 22, 30, mint);
  p(104, 7, 1, 16, pearl);
  p(118, 7, 1, 16, pearl);
  for (let i = 0; i < 4; i++) {
    const y = 15 + i * 15,
      x = 104 + (i % 2) * 15;
    p(x, y, 15, 15, ink);
    for (let j = 0; j < 15; j += 0.5) {
      p(x + j, y + j, 1, 0.5, mint);
      p(x + 15 - j, y + j, 1, 0.5, pearl);
      p(x, y + j, 1, 0.5, mint);
    }
  }
  highRise(p, 324, 18, 24, mint);
  for (let i = 0; i < 5; i++) {
    const x = 326 + i * 4;
    p(x, 13 + Math.abs(i - 2) * 2, 3, 54, ink);
    p(x, 13 + Math.abs(i - 2) * 2, 1, 54, mint);
  }
  highRise(p, 401, 32, 31, rose);
  for (let y = 33; y < 70; y += 4) p(401, y, 31, 1, rose);
  quay(p);
}

export function shanghai(p: Paint): void {
  harbor(p, gold);
  // Pudong's pair of observation spheres, three legs and needle.
  p(144, 6, 1, 56, pearl);
  p(142, 22, 6, 43, ink);
  for (let i = 0; i < 32; i++) {
    for (const side of [-1, 1]) p(144 + side * i * 0.72, 46 + i, 3, 1, pearl);
  }
  for (const [y, r] of [
    [24, 7],
    [51, 13],
  ] as const) {
    disk(p, 145, y, r, ink);
    disk(p, 145, y, r - 1, rose);
    disk(p, 143, y - 2, r - 3, "#dd217d");
    p(145 - r, y - 1, 2 * r, 2, pearl);
    p(145 - r + 1, y + 2, 2 * r - 2, 1, mint);
  }
  // Twisted tower beside the trapezoidal sky portal.
  for (let i = 0; i < 62; i++) {
    const x = 345 + Math.sin(i / 13) * 4;
    const w = 18 + i * 0.21;
    p(x, 11 + i, w, 1, ink);
    p(x, 11 + i, 1, 1, mint);
    p(x + w - 2, 11 + i, 2, 1, rose);
    p(x + 3, 11 + i, w - 7, 0.5, "#4765b6");
  }
  highRise(p, 388, 23, 24, mint);
  for (let j = 0; j < 12; j++) p(390 + j / 3, 25 + j, 20 - j * 0.67, 1, "#a02790");
  quay(p);
}

function onion(p: Paint, x: number, y: number, r: number, color: string): void {
  p(x - r * 0.65, y, 1.3 * r, 78 - y, brick);
  for (let i = -r / 2; i <= r / 2; i += 3) p(x + i, y, 1, 78 - y, pearl);
  for (let j = -r * 1.5; j <= r; j += 0.5) {
    const w = r * Math.sin(((j + 1.5 * r) * Math.PI) / (3 * r)) ** 1.7;
    p(x - w, y + j, 2 * w + 1, 0.5, color);
    for (let k = 0; k < 4; k++) {
      const dx = 0.5 * w * (k + Math.sin((j / r) * 2) - 1.5);
      if (Math.abs(dx) <= w) p(x + dx, y + j, 1.5, 0.5, pearl);
    }
  }
  p(x, y - r * 1.5 - 5, 0.5, 6, gold);
  p(x - 1.5, y - r * 1.5 - 3, 3.5, 0.5, pearl);
  p(x - r * 0.7, y + r, r * 1.4, 1, ink);
}

export function moscow(p: Paint): void {
  // Bright patterned domes on the red square.
  highRise(p, 73, 55, 127, gold);
  pitchedRoof(p, 136, 13, 22, 49, "#159384");
  for (let i = 0; i < 4; i++) p(136 - 3 * i, 17 + 8 * i, i * 6 + 1, 1, gold);
  onion(p, 136, 15, 6, gold);
  for (const [x, y, r, c] of [
    [91, 46, 12, rose],
    [180, 42, 13, "#2bb7a9"],
    [111, 37, 10, "#3f4eb1"],
    [154, 39, 9, brick],
    [132, 54, 12, "#e28326"],
  ] as const)
    onion(p, x, y, r, c);
  for (let x = 0; x < 480; x += 5) p(x, 72, 3, 6, brick);
  p(0, 75, 480, 3, brick);
  for (let x = 238; x < 480; x += 42) {
    const y = x === 364 ? 34 : 59;
    highRise(p, x - 12, y, 25, "#ff9062");
    pitchedRoof(p, x, y - (x === 364 ? 26 : 12), 13, x === 364 ? 26 : 12, "#168278");
    p(x - 13, y, 27, 2, brick);
  }
  disk(p, 364, 46, 9, gold);
  disk(p, 364, 46, 7, ink);
  p(364, 41, 1, 6, pearl);
  p(364, 46, 4, 1, pearl);
  p(364, 4, 1, 7, rose);
  p(361, 6, 7, 1, rose);
}
