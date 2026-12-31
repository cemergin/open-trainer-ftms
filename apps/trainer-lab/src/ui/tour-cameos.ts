export type Paint = (x: number, y: number, w: number, h: number, color: string) => void;

const ink = "#171335",
  pearl = "#fffddf",
  red = "#ff335a",
  gold = "#ffcc5c",
  cyan = "#6efaff";

// A pair of baguettes catches a lift over Paris.
function balloon(p: Paint, t: number): void {
  const x = 185 + t * 161;
  const y = 66 - t * 49 + 3 * Math.sin(t * 14);
  for (const side of [-1, 1]) {
    p(x + side * 4, y + 9, 1, 10, ink);
    for (let j = 0; j < 7; j++) {
      const bx = x + side * (2 + j / 2);
      p(bx - 1, y + 19 - j, 2, 1, j % 3 === 0 ? pearl : gold);
    }
  }
  p(x - 5, y + 18, 11, 5, ink);
  p(x - 4, y + 19, 9, 3, "#ef794a");
  for (let j = -10; j <= 12; j++) {
    const half = Math.round(Math.sqrt(112 - Math.min(j, 10) ** 2));
    p(x - half, y + j, half * 2 + 1, 1, ink);
    p(x - half + 1, y + j, half - 1, 1, "#395dff");
    p(x, y + j, half, 1, red);
    p(x - half / 3, y + j, (half * 2) / 3, 1, pearl);
  }
}

// One extremely formal duck leads the parade down the Thames.
function duckParade(p: Paint, t: number): void {
  for (let i = 0; i < 4; i++) {
    const x = t * 576 - 20 - i * 21;
    const y = 89 + Math.sin(t * 26 - i * 2);
    const s = i === 0 ? 1 : 0.65;
    p(x - 13 * s, y + 4 * s, 20 * s, 1, cyan);
    p(x - 6 * s, y, 11 * s, 4 * s, gold);
    p(x - 8 * s, y - s, 4 * s, 3 * s, gold);
    p(x - 5 * s, y + s, 5 * s, s, pearl);
    p(x + s, y - 6 * s, 7 * s, 7 * s, gold);
    p(x + 5 * s, y - 4 * s, s, 2 * s, ink);
    p(x + 8 * s, y - 2 * s, 4 * s, 2 * s, "#ff681f");
    if (i === 0) {
      p(x - 1, y - 7, 11, 2, ink);
      p(x + 1, y - 12, 7, 5, ink);
      p(x + 1, y - 9, 7, 1, red);
    }
  }
}

function junk(p: Paint, t: number): void {
  const x = 520 - 566 * t;
  const y = 88 + Math.sin(t * 24);
  p(x - 3, y - 1, 43, 2, gold);
  p(x, y + 1, 38, 3, ink);
  p(x + 4, y + 4, 30, 1, red);
  for (let i = 0; i < 3; i++) {
    const mast = x + 5 + i * 13;
    const h = 25 - Math.abs(i - 1) * 7;
    p(mast, y - h - 2, 1, h + 2, ink);
    for (let j = 0; j < h - 3; j++) {
      const billow = Math.sin((Math.PI * j) / h);
      const left = mast - billow * 4;
      p(left, y - h + j, 5 + 7 * billow, 1, j % 5 ? red : ink);
      p(left, y - h + j, 1, 1, gold);
    }
    p(mast + 2 * Math.sin(i + t * 20), y + 6, 6, 1, "#ff44668c");
  }
  p(x + 37, y + 4, 8, 1, pearl);
  p(x + 47, y + 5, 4, 1, pearl);
}

function dragonKite(p: Paint, t: number): void {
  const x = 562 * t - 16;
  const wave = (d: number): number => 40 + 8 * Math.sin(t * 19 - d / 7);
  for (let i = 12; i > 0; i--) {
    const size = 6 - i / 3;
    p(x - i * 4, wave(i * 4), size, size, red);
    p(x - i * 4, wave(i * 4), size, 1, gold);
  }
  const y = wave(0);
  p(x - 6, y - 8, 2, 8, gold);
  p(x + 1, y - 7, 2, 6, gold);
  p(x - 6, y - 4, 11, 11, red);
  p(x + 3, y, 8, 4, gold);
  p(x + 1, y - 3, 3, 3, pearl);
  p(x + 3, y - 2, 1, 2, ink);
  p(x + 5, y + 6, 5, 1, gold);
  for (let i = 0; i < 6; i++) p(x - 3 - i, y + 4 + i, 2, 1, cyan);
}

function cosmonaut(p: Paint, t: number): void {
  const x = 534 * t - 28;
  const y = 36 + 9 * Math.sin(t * 14);
  // A tiny astronaut waving from a rocket.
  p(x - 11, y - 13, 10, 8, pearl);
  p(x - 9, y - 11, 8, 5, ink);
  p(x - 7, y - 10, 3, 1, cyan);
  p(x - 9, y - 5, 6, 4, pearl);
  for (let i = 0; i < 7; i++) p(x - 11 - i * (1 + 0.45 * Math.sin(t * 51)), y - 4 - i, 2, 2, pearl);
  const tail = 7 + 3 * Math.sin(t * 79);
  p(x - 14 - tail, y, tail, 3, gold);
  p(x - 16, y - 5, 6, 13, red);
  p(x - 14, y - 3, 19, 9, pearl);
  p(x - 14, y + 4, 19, 2, cyan);
  for (let i = 0; i < 5; i++) p(x + 5 + i * 2, y - 3 + i, 2, 9 - i * 2, red);
  p(x - 2, y - 1, 4, 4, ink);
  p(x - 1, y, 2, 2, cyan);
}

function felucca(p: Paint, t: number): void {
  const x = 522 * t - 32;
  const y = 89 + Math.sin(t * 19);
  p(x, y, 28, 2, ink);
  p(x + 2, y + 2, 23, 1, gold);
  p(x + 4, y + 3, 19, 1, ink);
  p(x + 16, y - 23, 1, 23, ink);
  for (let i = 0; i < 24; i++) {
    const left = x + 4 + i * 0.88;
    p(left, y - i - 3, 21 - i * 0.85, 1, i % 6 ? pearl : gold);
    p(left - 1, y - i - 3, 1, 1, ink);
  }
  p(x + 20, y - 28, 5, 2, red);
  for (let i = 0; i < 4; i++) p(x + 10 + i * 4, y + 5 + Math.sin(i + t * 32), 4, 0.5, pearl);
}

export const tourCameos = {
  Paris: balloon,
  London: duckParade,
  "Hong Kong": junk,
  Shanghai: dragonKite,
  Moscow: cosmonaut,
  Cairo: felucca,
};
