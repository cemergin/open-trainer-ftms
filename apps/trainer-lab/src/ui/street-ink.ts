import type { Paint } from "./road";
import { oval } from "./roadside-details";

export const ink = "#181432",
  shade = "#493967",
  aqua = "#67f9f0",
  teal = "#168c98",
  cream = "#fff3cc",
  gold = "#ffb446",
  pink = "#ff5797",
  skin = "#ffac7b",
  rust = "#af4555";
export function cycle(t: number): number {
  return t - Math.floor(t);
}
export function offset(p: Paint, x: number, y: number): Paint {
  return (u, v, w, h, c) => p(x + u, y + v, w, h, c);
}

// Stepped strokes on the same grid as the sprite's outline.
export function line(
  p: Paint,
  x: number,
  y: number,
  u: number,
  v: number,
  size: number,
  c: string,
): void {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x - u), Math.abs(y - v))));
  for (let i = 0; i <= n; i++)
    p(
      Math.round(x + ((u - x) * i) / n) - size / 2,
      Math.round(y + ((v - y) * i) / n) - size / 2,
      size,
      size,
      c,
    );
}

export function box(p: Paint, x: number, y: number, w: number, h: number, c: string): void {
  p(x, y, w, h, ink);
  p(x + 1, y + 1, w - 2, h - 2, c);
  p(x + 1, y + 1, w - 2, 1, "#ffffd994");
  p(x + 1, y + h - 3, w - 2, 2, "#38163758");
  p(x + w - 4, y + 2, 3, h - 3, "#2515454f");
}

export function wheel(p: Paint, x: number, y: number, r: number): void {
  oval(p, x, y, r, r, ink);
  oval(p, x, y, r - 1, r - 1, "#968ead");
  oval(p, x, y, r - 2, r - 2, shade);
  p(x - 1, y - 1, 2, 2, cream);
}

export function stand(p: Paint, x = 0): void {
  box(p, x - 2.5, -30, 5, 29, teal);
  box(p, x - 7, -5, 14, 5, shade);
}

export function arm(p: Paint, x: number, y: number, u: number, v: number, c: string): void {
  line(p, x, y, u, v, 5, ink);
  line(p, x, y, u, v, 3, c);
  oval(p, u, v, 1.6, 1.7, skin);
}

// A pocket-sized spectator with a separate head pivot, jacket and shoes.
export function person(p: Paint, c: string, nod = 0, kick = 0): void {
  for (const side of [-1, 1]) {
    const h = side > 0 ? kick : 0;
    line(p, side * 2, -14, side * 3 + h, -3 - h, 5, ink);
    line(p, side * 2, -14, side * 3 + h, -3 - h, 2, shade);
    p(side * 3 + h - 2, -4 - h, 6, 4, ink);
    p(side * 3 + h - 1, -3 - h, 4, 1.5, cream);
  }
  box(p, -6, -24, 12, 13, c);
  p(-4, -21, 1, 7, "#ffffff65");
  p(0, -23, 2, 4, cream);
  p(-5, -14, 10, 1, ink);
  const head = offset(p, nod * 0.7, nod);
  oval(head, 0, -29, 6, 6, ink);
  oval(head, 1, -28, 4.5, 4, skin);
  head(-4, -32, 6, 3, ink);
  head(-4, -34, 5, 1, shade);
  head(-5, -28, 2, 2, skin);
  head(2, -29, 1.5, 2, ink);
  head(2, -26, 2, 1, cream);
  head(4, -27, 2, 1, skin);
  head(-2, -32, 5, 1, shade);
  head(-2, -28, 1, 3, "#e48267");
  head(2, -30, 2, 0.7, rust);
  head(3, -29, 0.65, 0.65, cream);
  head(-3, -25, 4, 1, rust);
}
