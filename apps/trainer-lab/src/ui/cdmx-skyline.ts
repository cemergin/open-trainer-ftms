import { bellasArtes } from "./bellas-artes";
import type { Paint } from "./road";
import { line, disk, ink, shade, cream, gold, pink } from "./street-ink";

const copper = "#a34d4c",
  amber = "#ff9e39",
  limestone = "#edd0ad",
  violet = "#775584";

function basin(p: Paint): void {
  // Atmospheric depth from the volcanic ridge to the foothills.
  for (let x = 0; x < 480; x += 0.5) {
    const d = Math.abs(x - 297);
    const snow = Math.max(0, 28 - d * 0.69);
    const top = 54 + 2 * Math.sin(x * 0.09) + Math.sin(x * 0.35) - snow;
    p(x, top, 0.5, 79 - top, x < 297 ? "#ba638a" : "#904e86");
    if (d < 13)
      p(x, top, 0.5, 2 + Math.sin(x * 1.7) + Math.cos(x * 0.45), x < 297 ? "#ffe2bb" : "#dbbad7");
    if (d < 34 && Math.sin(x * 0.8) > 0.3) p(x, top + 3, 0.5, 4 + Math.sin(x) * 3, "#873f733f");
    const ridge = 56 + 6 * Math.sin(x * 0.052) + 3 * Math.cos(x * 0.14) + Math.sin(x * 0.43);
    p(x, ridge, 0.5, 79 - ridge, "#673978");
  }
  for (let i = 0; i < 96; i++) {
    const x = i * 5,
      y = 57 + Math.round(Math.sin(i * 2.1) * 6 + Math.cos(i * 0.4) * 4);
    p(x, y, 5, 79 - y, shade);
    p(x, y, 1, 79 - y, "#c26a86");
    for (let j = 0; j < 4; j++)
      p(x + 1 + (j % 2) * 2, y + 1 + 2 * j, 1, 0.5, (i + j) % 3 ? cream : pink);
  }
}

function reforma(p: Paint, x: number, y: number, w: number, slope: number): void {
  for (let j = 0; j < w; j++) {
    const top = y + j * slope;
    p(x + j, top, 1, 76 - top, j < w * 0.68 ? "#352457" : "#211d48");
    p(x + j, top, 1, 1, "#ff9672");
    if (j % 3 === 0) p(x + j, top + 1, 0.5, 75 - top, "#84547f");
    for (let k = 0; k < 18; k++) {
      const row = y + k * 3;
      if (row < top + 2 || row >= 74) continue;
      p(x + j, row, 1, 0.5, "#826595");
      if (j % 3 === 1) p(x + j, row + 1, 1.5, 1, (j + k) % 4 === 0 ? cream : "#5473a1");
    }
  }
  p(x, y, 1, 76 - y, amber);
}

function latinoamericana(p: Paint): void {
  const center = 359;
  p(center - 0.5, 4, 1, 30, ink);
  for (let j = 0; j < 5; j++) p(center - 0.5, 5 + j * 2, 1, 1, cream);
  p(center - 1, 12, 2, 10, shade);
  p(center - 2, 16, 4, 8, ink);
  for (let i = 0; i < 28; i++) {
    const y = 20 + i * 2;
    const w = i < 3 ? 4 + i * 2 : i < 8 ? 8 : i < 22 ? 11 : 15;
    p(center - w, y, w * 2, 2, ink);
    p(center - w, y, w * 1.3, 1.5, "#864e80");
    p(center - w, y, 1.5, 2, limestone);
    for (let x = 2; x < w * 2 - 1; x += 2)
      p(center - w + x, y + 0.5, 1, 1, (x + i) % 5 === 0 ? gold : "#7fbbce");
  }
  for (const y of [24, 29, 34, 61]) {
    p(center - 11, y, 22, 2, ink);
    p(center - 11, y, 22, 0.5, cream);
    p(center - 10, y + 1, 20, 0.5, amber);
  }
  p(center - 1, 3.5, 2, 1.5, pink);
}

function victory(p: Paint): void {
  // Gilded wings, laurel wreath, broken chain and windblown skirt.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const tip = side * (8 + i * 0.9);
      const y = 7 + i * 1.3 + (side < 0 ? 1 : 0);
      line(p, side * 1.5, 16 + i * 0.4, tip, y, 1.6, copper);
      line(p, side * 1.5, 15.5 + i * 0.4, tip, y - 0.5, 1, gold);
      line(p, side * 2, 15.25 + i * 0.4, tip, y - 0.75, 0.5, cream);
    }
  }
  line(p, 1, 16, 8, 9, 2, copper);
  line(p, 1, 15.5, 8, 8.5, 1, gold);
  disk(p, 9, 6.5, 2.5, 2.5, gold, 0.8);
  p(8, 4, 2, 0.5, cream);
  line(p, -2, 16, -5, 21, 1.5, amber);
  for (let i = 0; i < 4; i++) p(-6 + i * 0.5, 21 + i, 1, 0.5, cream);
  disk(p, 0, 13, 2, 2.25, copper);
  disk(p, 0.5, 12.5, 1.5, 1.75, gold);
  p(0.5, 11.5, 1, 0.5, cream);
  for (let i = 0; i < 12; i++) {
    const x = -2 - i * i * 0.027;
    p(x, 15 + i, 2 - x, 1, copper);
    p(x + 0.5, 15 + i, 1.5 - x, 1, amber);
    p(x + 1, 15 + i, 1, 1, gold);
    p(0.5, 15 + i, 1, 1, cream);
  }
  disk(p, 0, 27, 3.5, 1.5, amber);
}

function angel(p: Paint): void {
  const column: Paint = (x, y, w, h, c) => p(116 + x, y, w, h, c);
  column(-5, 32, 10, 35, ink);
  column(-4, 32, 8, 34, violet);
  column(-2, 32, 5, 34, limestone);
  column(2, 32, 1, 34, cream);
  for (let j = 0; j < 8; j++) {
    const y = 33 + j * 4;
    line(column, -3.5, y + 2, 3.5, y, 0.5, "#af7982");
    column(-3, y, 1, 1, gold);
  }
  for (const [y, r] of [
    [28, 7],
    [31, 6],
    [62, 6],
    [65, 9],
    [70, 13],
    [74, 17],
  ] as const) {
    column(-r, y, 2 * r, 4, ink);
    column(-r + 1, y + 0.5, 2 * r - 2, 2, violet);
    column(-r * 0.35, y + 0.5, r * 1.15, 2, limestone);
    column(-r, y, r * 2, 0.5, cream);
    for (let i = 1; i < 2 * r - 1; i += 2) column(i - r, y + 1, 0.5, 1.5, copper);
  }
  for (const side of [-1, 1]) {
    disk(column, side * 9, 66, 2, 2, ink);
    column(side * 9 - 2, 67, 4, 4, ink);
    column(side * 9 + 1, 65, 1, 4, amber);
  }
  victory(column);
}

export function cdmx(p: Paint): void {
  basin(p);
  reforma(p, 7, 22, 28, 0.45);
  reforma(p, 43, 42, 21, -0.5);
  reforma(p, 72, 24, 19, 1);
  reforma(p, 144, 40, 15, -0.8);
  reforma(p, 166, 44, 18, 0.1);
  reforma(p, 449, 36, 26, -0.5);
  bellasArtes(p);
  latinoamericana(p);
  angel(p);
  // Night traffic below the skyline, visible between jacarandas.
  p(0, 76, 480, 21, "#311d45");
  for (let i = 0; i < 160; i++) {
    const x = i * 3,
      y = 79 + ((i * 7) % 16);
    p(x, y, 2 + (i % 3), 0.5, i % 2 ? "#bc6688" : "#53658b");
  }
}
export function boulevard(p: Paint): void {
  for (let i = -3; i < 52; i++) {
    const x = i * 10;
    const y = 76 + Math.sin(i * 9) * 2 + (x > 365 && x < 455 ? 4 : 0);
    p(x - 1, y, 3, 9, ink);
    disk(p, x, y, 8, 4, ink);
    disk(p, x - 1, y - 1, 6, 3, "#59337c");
    p(x - 4, y - 3, 3, 1, "#bb79c8");
    p(x + 2, y - 1, 2, 0.5, "#9a56a9");
    p(x, 84, 10, 1, ink);
    p(x, 85, 10, 0.5, "#d1738a");
    if (i % 4 === 0) {
      p(x, 70, 0.75, 15, ink);
      p(x - 2, 70, 5, 0.75, ink);
      p(x - 1, 70.75, 3, 1, cream);
      p(x - 3, 71, 7, 2, "#ffb86546");
    }
  }
}
export function reformaLights(p: Paint, time: number): void {
  for (let i = 0; i < 12; i++) {
    const x = ((i * 53 + time * 14 * ((i % 3) + 1)) % 510) - 15;
    const y = 86 + (i % 3) * 3;
    p(x, y, 10, 2, ink);
    p(x + 1, y, 7, 1, i % 2 ? "#e34887" : "#ffd895");
    p(x + 3, y - 1.5, 4, 1, "#81b3ca");
    p(x + 4, y - 1, 1, 1, ink);
    p(x, y, 1, 1, pink);
    p(x + 8, y, 2, 1, cream);
    p(x + 10, y + 1, 3, 0.5, "#ffce938a");
  }
  const pulse = (1 + Math.sin(time * 3)) * 0.5;
  p(358 - pulse, 3.5, 2 + 2 * pulse, 1, "#ff496ca0");
  p(358.5, 3.5, 1, 1, cream);
  p(124.5, 5.5, 0.8, 1, cream);
  p(123.5, 6, 1 + pulse * 2, 0.5, "#fff6ca93");
}
