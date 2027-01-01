import type { Paint } from "./road";
import { cycle, ink, line } from "./street-ink";

const bark = "#674357",
  sun = "#d18777",
  rim = "#ffbfa1";
const violet = "#63399c",
  lilac = "#b06aee",
  pale = "#ffb5f5",
  bloom = "#e180ff";

// Each spray is anchored on a fork, with separate tips that move in the wind.
const crowns = [
  [-20, -41, 9],
  [-9, -43, 10],
  [9, -41, 10],
  [21, -45, 8],
  [-19, -50, 10],
  [0, -51, 13],
  [14, -53, 12],
  [-10, -57, 11],
  [5, -60, 11],
  [15, -60, 7],
  [-3, -63, 7],
  [-24, -46, 6],
  [-13, -48, 7],
  [11, -48, 7],
  [22, -52, 7],
] as const;

function wood(p: Paint): void {
  // Tapered trunk with bands of reflected violet in the bark.
  for (let i = 0; i < 31; i++) {
    const x = -2 * Math.sin(i * 0.17) + i * 0.035;
    const r = 2.6 + Math.max(0, 6 - i) * 0.55 - i * 0.028;
    p(x - r, -1 - i, 2 * r, 1, ink);
    p(x - r + 0.6, -1 - i, 1.28 * r, 1, bark);
    p(x - r + 0.6, -1 - i, 0.75, 1, i % 6 ? sun : rim);
    p(x + 0.4, -1 - i, 0.55, 1, i % 4 ? "#775079" : "#a46a76");
    if (i % 3 === 1) p(x - 1, -1 - i, 0.8, 1, "#3b244c");
  }
  for (const s of [-1, 1]) {
    line(p, s, -5, s * 9, -0.8, 1.5, ink);
    line(p, s, -5, s * 8, -1.5, 0.7, sun);
  }
}

function branch(p: Paint, x: number, y: number, u: number, v: number, width: number): void {
  line(p, x, y, u, v, width, ink);
  line(p, x - 0.4, y - 0.25, u - 0.4, v - 0.25, width * 0.57, bark);
  line(p, x - width * 0.27, y - 0.5, u - width * 0.27, v - 0.5, 0.55, sun);
}

function forks(p: Paint): void {
  branch(p, -1, -15, -11, -28, 3.8);
  branch(p, -11, -28, -23, -33, 2.6);
  branch(p, -23, -33, -27, -43, 1.35);
  branch(p, -11, -28, -12, -45, 2.1);
  branch(p, -12, -32, -21, -43, 1.3);
  branch(p, 2, -22, 12, -31, 3.7);
  branch(p, 12, -31, 22, -36, 2.3);
  branch(p, 22, -36, 25, -48, 1.5);
  branch(p, 12, -31, 14, -48, 1.6);
  branch(p, 1, -27, -5, -43, 3);
  branch(p, -5, -43, -14, -54, 1.75);
  branch(p, 1, -29, 7, -39, 1.7);
  branch(p, 7, -39, 3, -52, 1);
  for (let i = 0; i < 7; i++) {
    const x = i * 7 - 21;
    line(p, x, -37 - Math.abs(x % 5), x - 5, -45, 1, ink);
  }
}

function leaves(p: Paint, x: number, y: number, s: number): void {
  for (let i = 0; i < 5; i++) {
    const u = x + s * i,
      v = y + 0.2 * i * i;
    p(u, v, 1, 1.5, "#154752");
    p(u + s, v, 1.5, 0.75, "#39ac91");
    p(u - s, v + 1, 1, 1, "#286f68");
  }
}

// Irregular stepped masses beneath the small sunlit flowers keep the
// canopy readable further down the road. Only the twigs move independently.
function cluster(p: Paint, x: number, y: number, r: number, i: number): void {
  for (let row = -5; row <= 5; row++) {
    const span = r * (1 - row * row * 0.027);
    const left = x - span + Math.sin(row * 8 + i) * 1.35;
    const w = span * 2 + 0.7 * Math.cos(row * i);
    p(left - 1, y + row, w + 1, 1.5, row < 0 ? violet : "#352051");
    p(left, y + row, w * 0.8, 1, row < 1 ? "#8e49ce" : "#54307e");
    if (row < 0) p(left + 1, y + row, w * 0.51, 1, lilac);
  }
  for (let j = 0; j < 11; j++) {
    const u = x + Math.sin(i * 8 + j * 2.4) * (r - 1);
    const v = y - 1 + Math.sin(j * 6.92 + i * 0.63) * 4;
    const lit = j % 3 !== 0;
    p(u - 1, v, 2.5, 1.4, lit ? lilac : violet);
    p(u, v + 1, 1.5, 1, lit ? "#8349c0" : "#3b296b");
    p(u - 0.5, v - 0.5, 1.25, 0.9, lit ? bloom : "#b75adc");
    p(u + 1, v + 0.25, 0.75, 0.75, lit ? pale : lilac);
    if (j % 4 === 0) p(u - 0.5, v - 1, 1, 0.55, "#ffe0fb");
  }
}

export function jacaranda(p: Paint, t: number): void {
  wood(p);
  forks(p);
  let i = 0;
  for (const [x, y, r] of crowns) {
    const wind = Math.sin(t * 1.4 + i * 0.25) * 0.68;
    cluster(p, x + wind, y, r, i);
    if (i % 3 === 0) leaves(p, x + wind, y + 3, x < 0 ? -1 : 1);
    i++;
  }
  for (let j = 0; j < 9; j++) {
    const u = Math.sin(j * 13) * 24;
    const y = -39 + Math.sin(j * 8) * 3;
    for (let k = 0; k < 5; k++) {
      const x = u + Math.sin(t * 2 + k * 0.22 + j) * k * 0.33;
      p(x, y + k, 2 - k * 0.25, 1, lilac);
      p(x + 0.5, y + k, 1, 0.5, k % 2 ? pale : bloom);
    }
  }
  for (let j = 0; j < 12; j++) {
    const fall = cycle(t * (0.14 + (j % 3) * 0.025) + j * 0.137);
    const x = 19 * Math.sin(j * 9) + Math.sin(9 * fall + j) * 4 + fall * 4;
    const y = -36 + fall * 35;
    p(x, y, 0.7 + Math.abs(Math.cos(fall * 18)), 0.75, j % 2 ? pale : lilac);
    p(x + 0.25, y + 0.5, 0.65, 0.5, violet);
  }
  for (let j = 0; j < 32; j++) {
    const x = Math.sin(j * 71) * 15,
      y = -0.75 - (j % 3) * 0.48;
    p(x, y, 1 + (j % 4) * 0.5, 0.7, j % 3 ? lilac : pale);
  }
}
