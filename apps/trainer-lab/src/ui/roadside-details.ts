import type { Paint } from "./road";

// Three columns per letter, encoded top to bottom. Keep the lettering on
// the same pixel grid as the sign, including when projected in perspective.
const letters: Record<string, readonly number[]> = {
  J: [8, 16, 15],
  K: [31, 4, 27],
  Q: [14, 17, 30],
  W: [31, 12, 31],
  Y: [3, 28, 3],
  Z: [25, 21, 19],
  0: [31, 17, 31],
  1: [18, 31, 16],
  2: [29, 21, 23],
  3: [21, 21, 31],
  4: [7, 4, 31],
  6: [31, 21, 29],
  7: [1, 1, 31],
  8: [31, 21, 31],
  9: [23, 21, 31],
  ".": [0, 16, 0],
  ":": [0, 10, 0],
  "+": [4, 14, 4],
  $: [18, 31, 9],
  "/": [24, 4, 3],
  "£": [20, 31, 21],
  M: [31, 6, 31],
  S: [18, 21, 9],
  A: [30, 5, 30],
  B: [31, 21, 10],
  C: [14, 17, 17],
  D: [31, 17, 14],
  E: [31, 21, 17],
  F: [31, 5, 1],
  G: [14, 17, 29],
  H: [31, 4, 31],
  I: [17, 31, 17],
  L: [31, 16, 16],
  N: [31, 2, 31],
  O: [14, 17, 14],
  P: [31, 5, 2],
  R: [31, 5, 26],
  T: [1, 31, 1],
  U: [15, 16, 15],
  V: [7, 24, 7],
  X: [27, 4, 27],
  5: [23, 21, 9],
  " ": [0, 0, 0],
};

export function lettering(p: Paint, word: string, y: number, size: number, color: string): void {
  let x = (0.5 - word.length * 2) * size;
  for (const letter of word) {
    for (const bits of letters[letter] ?? [0, 0, 0]) {
      for (let row = 0; row < 5; row++)
        if (bits & (1 << row)) p(x, y + size * row, size, size, color);
      x += size;
    }
    x += size;
  }
}

// Stepped corners keep small silhouettes readable as they approach the rider.
export function oval(p: Paint, x: number, y: number, w: number, h: number, c: string): void {
  p(x - w, y - h * 0.5, w * 2, h, c);
  p(x - w * 0.75, y - h * 0.8, w * 1.5, h * 1.6, c);
  p(x - w * 0.5, y - h, w, h * 2, c);
}

export function lanternGlass(p: Paint, x: number, y: number, size: number): void {
  const ink = "#171331";
  for (let i = 0; i < 7; i++) {
    const w = (6 - i * 0.34) * size,
      top = y + i * 2;
    p(x - w, top, 2 * w, 2, ink);
    p(x - w + 1, top, 2 * w - 2, 2, "#ff954a");
    p(x - w + 1, top, 1.2, 2, "#ffe78d");
    p(x - w * 0.58, top, w, 2, i === 6 ? "#ffbf62" : "#fff7c9");
    p(x - w * 0.58, top, 0.65, 2, "#733453");
    p(x + w * 0.42, top, 0.85, 2, ink);
  }
  p(x - 0.9, y + 3, 1.8, 7, "#ffffff");
  p(x - 5 * size, y + 2, 10 * size, 0.8, "#8e4658");
  p(x - 4 * size, y + 13, 8 * size, 1.6, ink);
  p(x - 3 * size, y + 14, 6 * size, 0.75, "#ffbd53");
  p(x - 7 * size, y - 1, 14 * size, 1.6, ink);
  for (let i = 0; i < 4; i++) {
    const w = (6 - i * 1.4) * size;
    p(x - w, y - 2 - i, 2 * w, 1, ink);
    p(x - w + 1, y - 2 - i, 1.4, 1, "#976283");
  }
  p(x - 5 * size, y - 1, 7 * size, 0.5, "#ffe28f");
  oval(p, x, y - 6, 1.2, 1.5, "#ffb344");
}

// Paint both arcs separately so the opening reveals the support behind it.
export function lifeRing(p: Paint, cx: number, cy: number, scale: number): void {
  const draw: Paint = (x, y, w, h, c) => p(cx + x * scale, cy + y * scale, w * scale, h * scale, c);
  for (let i = 0; i < 80; i++) {
    const a = (i * Math.PI) / 40,
      r = 10.25 - 1.3 * Math.cos(4 * a);
    draw(Math.cos(a) * r - 0.46, Math.sin(a) * r - 0.46, 0.92, 0.92, i % 2 ? "#ae6655" : "#ffdd97");
  }
  for (let i = -22; i < 22; i++) {
    const y = i * 0.5 + 0.25;
    const outer = Math.sqrt(121 - y * y),
      inner = Math.sqrt(Math.max(0, 36 - y * y));
    const w = outer - inner,
      band = Math.abs(y) < 2.5;
    if (inner === 0) {
      // Continuous top and bottom arcs with a single red canvas wrap.
      const edge = Math.min(outer, 2.75);
      draw(-outer, y - 0.25, outer * 2, 0.5, y < 0 ? "#ffedc0" : "#bd8196");
      draw(-edge, y - 0.25, edge * 2, 0.5, y < 0 ? "#ff3949" : "#c22c49");
      draw(-edge * 0.8, y - 0.25, edge * 0.35, 0.5, "#ff8566");
      continue;
    }
    for (const side of [-1, 1]) {
      const x = side < 0 ? -outer : inner;
      draw(x, y - 0.25, w, 0.5, "#53244c");
      draw(x + w * 0.06, y - 0.25, w * 0.86, 0.5, band ? "#a5214a" : "#bd8196");
      draw(x + w * 0.12, y - 0.25, w * 0.63, 0.5, band ? "#ff3949" : "#ffedc0");
      draw(x + w * 0.2, y - 0.25, w * 0.2, 0.5, band ? "#ff9871" : "#ffffff");
    }
  }
  for (const d of [-1, 1]) {
    for (const sign of [-1, 1]) {
      draw(2.75 * d - 0.3, sign * 8.5 - 2.2, 0.6, 4.4, "#8f3654");
      draw(8.6 * d - 2, sign * 2.5 - 0.3, 4, 0.6, "#8f3654");
    }
  }
}
