import type { City } from "./circuit-map";

type Paint = (x: number, y: number, w: number, h: number, color: string) => void;
const night = "#161636",
  pink = "#ff639c",
  cyan = "#63fcff",
  white = "#fffcd6";

function dolphin(p: Paint, t: number): void {
  const x = 339 + 100 * t;
  const jump = (t * 2) % 1;
  const y = 93 - Math.sin(Math.PI * jump) * 16;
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

const appearances = { Miami: dolphin, Tokyo: saucer, Istanbul: ferry, "New York": airship };
export function cameo(p: Paint, city: City, elapsed: number): void {
  const seconds = (elapsed + 33) % 41;
  if (seconds < 8) appearances[city](p, seconds / 8);
}
