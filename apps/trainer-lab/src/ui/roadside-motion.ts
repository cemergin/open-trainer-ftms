import type { Paint } from "./road";

// Reflections use translucent strokes so the baked shadow stays solid.
export function glint(p: Paint, x: number, y: number, phase: number): void {
  const r = 0.42 + 1.65 * ((1 + Math.sin(phase)) * 0.5) ** 4;
  p(x - r, y - 0.3, 2 * r, 0.6, "#fff8cef0");
  p(x - 0.3, y - r, 0.6, 2 * r, "#fff8cef0");
}

// A pair of stepped highlights crossing a pane, clipped to its edges.
export function reflection(
  p: Paint,
  x: number,
  y: number,
  w: number,
  h: number,
  time: number,
): void {
  const travel = (w + h + 5) * (0.5 + 0.5 * Math.sin(time));
  for (let i = 0; i < h; i++) {
    const offset = travel - i;
    if (offset > 0 && offset < w - 1.75) p(x + offset, y + i, 1.75, 1, "#c0fbff80");
    if (offset > 4 && offset < w + 3) p(x + offset - 4, y + i, 0.8, 1, "#fff8d591");
  }
}

export function tassel(p: Paint, x: number, y: number, phase: number): void {
  for (let i = 0; i < 6; i++) {
    const u = x + Math.sin(phase - i * 0.16) * i * 0.42;
    const w = 1 + i * 0.12;
    p(u - w, y + i, w * 2, 1, "#bf2349");
    p(u - w + 0.45, y + i, w, 1, "#ff5451");
    p(u - w + 0.3, y + i, 0.6, 1, "#ffcc68");
  }
}

// A warm core and two stepped pools of light through the glass.
export function lampGlow(p: Paint, x: number, y: number, phase: number): void {
  const pulse = Math.sin(phase) * 0.65 + Math.sin(phase * 2.3) * 0.32;
  const r = 4 + pulse;
  p(x - 1.5, y - 3.4, 3, 7, "#ffae4261");
  p(x - 1.1 + 0.48 * Math.sin(phase), y - 3.3 - pulse, 1.9, 5.4 + pulse, "#ffd064");
  p(x - r, y - 5.5, r * 2, 11, "#ffc95938");
  p(x - r - 1.4, y - 3.5, 2 * r + 2.8, 7, "#ffb54825");
  p(x - 0.62 + pulse * 0.32, y - 1.45 - pulse, 1.24, 4.25 + pulse, "#fffffff2");
}
