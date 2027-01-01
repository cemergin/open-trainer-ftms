import { balloons } from "./cdmx-street";
import type { City } from "./circuit-map";
import { tourCameos, type Paint } from "./tour-cameos";

const night = "#161636",
  pink = "#ff639c",
  cyan = "#63fcff",
  white = "#fffcd6";

function dolphin(p: Paint, t: number): void {
  const x = 339 + 100 * t;
  const jump = (t * 2) % 1;
  const y = 91 - Math.sin(Math.PI * jump) * 16;
  p(x, y, 11, 3, night);
  p(x + 9, y + 1, 6, 1, night);
  p(x + 3, y - 2, 3, 3, night);
  p(x + 2, y - 3, 2, 1, night);
  p(x - 2, y + 2, 4, 2, night);
  p(x - 4, y + 1, 2, 5, night);
  p(x + 3, y + 3, 6, 1, cyan);
  p(x + 9, y, 1, 1, white);
  for (let i = 0; i < 7; i++) p(x - i * 3, 94 - Math.sin(i + 5 * jump) * 2, 2, 1, white);
}
function ferry(p: Paint, t: number): void {
  const x = t * 180 - 32;
  for (let i = 0; i < 6; i++) p(x - i * 5, 94 + (i % 2), 3, 1, white);
  p(x, 91, 33, 3, night);
  p(x + 1, 90, 33, 1, pink);
  p(x + 5, 85, 24, 5, white);
  p(x + 10, 82, 11, 3, white);
  p(x + 8, 80, 3, 5, night);
  p(x + 23, 78, 1, 8, night);
  p(x + 20, 78, 4, 2, pink);
  for (let i = 0; i < 5; i++) p(x + 7 + 4 * i, 86, 2, 2, night);
  for (let i = 0; i < 4; i++)
    p(x + 7 - i * 4, 77 - i * 3 + Math.sin(i + t * 30), 3, 2, "#fff5dc99");
}
function airship(p: Paint, t: number): void {
  const x = 150 + 205 * t,
    y = 27 + Math.sin(t * 10) * 3;
  p(x - 4, y - 4, 6, 14, pink);
  p(x + 5, y + 9, 10, 4, night);
  for (let i = 0; i < 10; i++)
    p(
      x + Math.abs(i - 5),
      y + i,
      27 - 2 * Math.abs(i - 5),
      1,
      i < 2 ? white : i < 6 ? pink : night,
    );
  p(x + 6, y + 3, 15, 4, night);
  for (let i = 0; i < 3; i++) p(x + 9 + i * 3, y + 4, 2, 2, cyan);
}
function saucer(p: Paint, t: number): void {
  const x = 126 + 220 * t,
    y = 26 + 10 * Math.sin(t * 15);
  p(x - 6, y - 5, 12, 6, night);
  p(x - 4, y - 7, 8, 5, cyan);
  p(x - 2, y - 6, 3, 1, white);
  p(x - 13, y, 26, 3, night);
  p(x - 9, y + 3, 18, 2, pink);
  for (let i = 0; i < 6; i++)
    p(x - 11 + i * 4, y + 1, 2, 1, Math.floor(t * 35 + i) % 2 ? white : cyan);
  if (t > 0.38 && t < 0.63)
    for (let j = 0; j < 34; j++) p(x - 3 - j / 4, y + 5 + j, 6 + j / 2, 1, "#57fff955");
}

const heart = ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"];

// The tow line and banner follow the plane's earlier altitude.
function stuntPlane(p: Paint, t: number): void {
  const x = 560 * t - 20;
  const altitude = (offset: number): number => 34 + 8 * Math.sin((x - offset) / 43);
  const y = altitude(0);
  for (let i = 0; i < 22; i++) p(x - 11 - i, altitude(i + 11), 1, 0.5, white);
  for (let i = 0; i < 17; i++) {
    const by = altitude(33 + i) + Math.sin(40 * t - i / 3);
    p(x - 33 - i, by - 5, 1, 10, night);
    p(x - 33 - i, by - 4, 1, 8, white);
    heart.forEach((row, j) => {
      if (row[i - 5] === "1") p(x - 33 - i, by - 3 + j, 1, 1, pink);
    });
  }
  p(x - 11, y - 5, 3, 5, pink);
  p(x - 11, y - 1, 21, 3, night);
  p(x - 4, y - 2, 14, 2, pink);
  p(x + 1, y - 4, 5, 2, cyan);
  p(x - 4, y - 6, 4, 4, night);
  p(x - 4, y + 1, 5, 5, night);
  p(x - 4, y + 5, 5, 1, pink);
  const prop = 1 + Math.abs(Math.sin(t * 128)) * 4;
  p(x + 11, y - prop, 1, prop * 2, white);
  p(x + 10, y - 1, 3, 2, pink);
}

function wake(p: Paint, x: number, y: number, t: number): void {
  for (let i = 0; i < 9; i++) {
    const d = (i * 3 + t * 60) % 27;
    p(x - d, y + (i % 3) - 1, 4 - d / 8, 0.5, i % 2 ? white : cyan);
  }
}

function canalBoat(p: Paint, t: number): void {
  const x = 545 * t - 36;
  const y = 89 + Math.sin(t * 18);
  wake(p, x, y + 3, t);
  p(x, y, 32, 3, night);
  p(x + 2, y + 3, 28, 1, pink);
  p(x - 1, y - 1, 35, 1, white);
  p(x + 8, y - 6, 20, 5, night);
  p(x + 9, y - 7, 18, 1, white);
  for (let i = 0; i < 5; i++) {
    p(x + 9 + 4 * i, y - 5, 2.5, 3, cyan);
    p(x + 9 + 4 * i, y + 5, 3, 0.5, "#66e1ff88");
  }
  // A tiny black cat watches from the stern.
  p(x + 1, y - 6, 5, 5, night);
  for (const side of [0, 3]) {
    p(x + 1 + side, y - 8, 1.5, 2, night);
    p(x + 2 + side * 0.75, y - 5, 1, 1, white);
  }
  p(x - 2, y - 3, 4, 1, night);
  p(x - 2, y - 5 + Math.sin(t * 30), 1, 3, night);
}

function gulls(p: Paint, t: number): void {
  for (let i = 0; i < 3; i++) {
    const x = 495 - 550 * t + i * 19;
    const y = 36 + i * 6 + 7 * Math.sin(t * 15 - i);
    const wing = Math.sin(t * 52 - 2 * i);
    p(x - 4, y, 8, 1.5, night);
    p(x - 4, y - 1, 6, 1.5, white);
    p(x - 6, y, 2, 1, "#ffad46");
    for (const side of [-1, 1])
      for (let j = 0; j < 8; j++) p(x + j * side, y - 1 - j * wing, 1, 1.5, j >= 6 ? night : white);
    if (i === 0) {
      p(x - 7, y + 1, 5, 1, cyan);
      p(x - 2, y + 1 + wing, 1, 2, cyan);
    }
  }
}

function longtail(p: Paint, t: number): void {
  const x = t * 558 - 44;
  const y = 90 + Math.sin(t * 35) * 0.5;
  wake(p, x - 8, y + 4, t);
  for (let i = 0; i < 12; i++) p(x - i, y - 2 + i / 2, 1, 1, night);
  p(x - 2, y - 4, 5, 4, night);
  p(x + 5, y - 7, 1, 8, night);
  p(x + 23, y - 7, 1, 8, night);
  p(x + 3, y - 7, 23, 1, night);
  p(x + 4, y - 9, 21, 2, "#ffb02e");
  for (let i = 0; i < 4; i++) p(x + 6 + 5 * i, y - 5, 2, 5, night);
  for (let i = 0; i < 40; i++) {
    const bow = y - Math.max(0, i - 28) ** 2 / 20;
    p(x + i, bow, 1, 3, night);
    p(x + i, bow, 1, 1, cyan);
    p(x + i, bow + 2, 1, 1, pink);
  }
  p(x + 38, y - 11, 2, 9, night);
  for (let i = 0; i < 8; i++) p(x + 39 - i, y - 8 + Math.sin(t * 55 + i / 2), 1, 2, pink);
}

const appearances: Record<City, (p: Paint, t: number) => void> = {
  Miami: dolphin,
  Tokyo: saucer,
  Istanbul: ferry,
  "New York": airship,
  "Los Angeles": stuntPlane,
  Amsterdam: canalBoat,
  Athens: gulls,
  Bangkok: longtail,
  Sydney: dolphin,
  "Rio de Janeiro": gulls,
  "Ciudad de México": balloons,
  Singapore: airship,
  "San Francisco": ferry,
  ...tourCameos,
};

export function cameo(p: Paint, city: City, elapsed: number): void {
  const seconds = (elapsed + 33) % 41;
  if (seconds < 8) appearances[city](p, seconds / 8);
}
