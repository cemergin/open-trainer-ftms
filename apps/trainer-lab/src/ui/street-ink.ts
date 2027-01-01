import type { Paint } from "./road";

export const ink = "#15122e",
  shade = "#483763",
  aqua = "#76f7fb",
  teal = "#168b97",
  cream = "#fff3cc",
  gold = "#ffb446",
  pink = "#ff5797",
  skin = "#ffb486",
  rust = "#af4555";
export function cycle(t: number): number {
  return t - Math.floor(t);
}
export function offset(p: Paint, x: number, y: number): Paint {
  return (u, v, w, h, c) => p(x + u, y + v, w, h, c);
}

// Trace half-pixel stairs. Merge horizontal runs to keep fine strokes cheap.
export function line(
  p: Paint,
  x: number,
  y: number,
  u: number,
  v: number,
  size: number,
  c: string,
): void {
  const n = Math.max(1, Math.ceil(2 * Math.max(Math.abs(x - u), Math.abs(y - v))));
  let left = Math.round(x * 2) / 2,
    right = left,
    top = Math.round(y * 2) / 2;
  for (let i = 1; i <= n; i++) {
    const a = Math.round(2 * (x + ((u - x) * i) / n)) / 2,
      b = Math.round(2 * (y + ((v - y) * i) / n)) / 2;
    if (b !== top) {
      p(left - size / 2, top - size / 2, right - left + size, size, c);
      left = right = a;
      top = b;
    } else {
      left = Math.min(left, a);
      right = Math.max(right, a);
    }
  }
  p(left - size / 2, top - size / 2, right - left + size, size, c);
}

// Elliptical scan lines also support an open centre, e.g. a wheel or lamp.
export function disk(
  p: Paint,
  x: number,
  y: number,
  rx: number,
  ry: number,
  c: string,
  edge = Math.max(rx, ry),
): void {
  const rows = Math.round(4 * ry);
  for (let i = 0; i < rows; i++) {
    const dy = (i + 0.5) * 0.5 - rows * 0.25;
    const outer = Math.max(
      0.5,
      Math.round(2 * rx * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2))) / 2,
    );
    const hole =
      Math.abs(dy) < ry - edge && rx > edge
        ? Math.round(2 * (rx - edge) * Math.sqrt(1 - (dy / (ry - edge)) ** 2)) / 2
        : 0;
    const top = y + dy - 0.25;
    if (!hole) p(x - outer, top, outer * 2, 0.5, c);
    else if (outer > hole) {
      p(x - outer, top, outer - hole, 0.5, c);
      p(x + hole, top, outer - hole, 0.5, c);
    }
  }
}

// Small pixel masks for asymmetric outlines and shading. Each letter is
// half a source unit, so a face stays legible when enlarged in the gallery.
export function stamp(
  p: Paint,
  x: number,
  y: number,
  rows: readonly string[],
  palette: Record<string, string>,
): void {
  rows.forEach((row, i) => {
    for (let j = 0; j < row.length;) {
      const key = row.charAt(j);
      let end = j + 1;
      while (row.charAt(end) === key) end++;
      const color = palette[key];
      if (color) p(x + j * 0.5, y + i * 0.5, (end - j) * 0.5, 0.5, color);
      j = end;
    }
  });
}

export function box(p: Paint, x: number, y: number, w: number, h: number, c: string): void {
  const depth = Math.min(2, w * 0.16),
    lip = Math.min(1.5, h * 0.22);
  p(x + 0.5, y, w - 1, h, ink);
  p(x, y + 0.5, w, h - 1, ink);
  p(x + 0.75, y + 0.75, w - 1.5, h - 1.5, c);
  p(x + 0.75, y + 0.75, w - 1.5, 0.5, "#fff6d995");
  p(x + 0.75, y + 1.25, 0.5, h - 2, "#fff0ca63");
  p(x + w - depth - 0.75, y + 1.25, depth, h - 2, "#24154370");
  p(x + 0.75, y + h - 0.75 - lip, w - 1.5, lip, "#38163869");
  p(x + w - 1, y + 1, 0.5, h - 2, "#ae9bf653");
  p(x + 1, y + 0.75, Math.max(0.5, w * 0.26), 0.5, "#fffbd9b8");
}
export function glass(p: Paint, x: number, y: number, w: number, h: number): void {
  p(x, y, w, h, "#2a4c8550");
  p(x, y, w, 0.5, "#9cfaffac");
  p(x, y + h - 0.5, w, 0.5, "#94c1f561");
  for (let i = 0; i < h; i++) {
    const u = x + (h - i) * 0.47;
    p(u, y + i, Math.min(w * 0.13, 3), 1, "#e7faff24");
    p(u + w * 0.18, y + i, 1, 1, "#e7faff1b");
  }
}

export function wheel(p: Paint, x: number, y: number, r: number, spokes = false): void {
  disk(p, x, y, r, r, ink, spokes ? 1.4 : r);
  disk(p, x, y, r - 1, r - 1, "#ada6c8", 0.5);
  if (!spokes) disk(p, x, y, r - 1.5, r - 1.5, shade);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 6;
    const dx = (r - 1.5) * Math.cos(a),
      dy = (r - 1.5) * Math.sin(a);
    line(p, x - dx, y - dy, x + dx, y + dy, spokes ? 0.5 : 0.8, spokes ? "#d8e1e9" : "#9287ac");
  }
  disk(p, x, y, 1.75, 1.75, ink);
  p(x - 0.75, y - 0.75, 1.5, 1.5, cream);
  p(x - r * 0.36, y - r + 0.5, r * 0.55, 0.5, "#7487ad");
}
export function stand(p: Paint, x = 0): void {
  box(p, x - 1.75, -30, 3.5, 29, "#616180");
  p(x - 1, -28, 0.5, 24, "#e2dafa");
  for (const y of [-12, -6]) box(p, x - 2.5, y, 5, 3, shade);
  box(p, x - 5.5, -4, 11, 4, "#716689");
  for (const dx of [-4, 3]) p(x + dx, -3, 1, 1, cream);
}
