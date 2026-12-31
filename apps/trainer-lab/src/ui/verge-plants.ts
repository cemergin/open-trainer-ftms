import type { Paint } from "./road";

// Each blade bends out of its own root. Draw the shadowed leaves first,
// then fold a sunlit face over the spine of the foreground blades.
function blade(p: Paint, tip: number, height: number, sway: number, front: boolean): void {
  const edge = front ? "#95efb9" : "#42bca4";
  const face = front ? "#279f87" : "#136377";
  const shade = front ? "#105370" : "#273456";
  for (let i = 0; i < 10; i++) {
    const t = i / 10;
    const x = tip * (0.24 + 0.76 * t * t) + sway * t * t;
    const y = -1 - height * t;
    const r = 0.45 + (1 - t) * (2.2 + 1.8 * t);
    const h = height / 10 + 0.28;
    p(x - r - 0.38, y - h, r * 2 + 0.76, h, "#191637");
    p(x - r, y - h, r * 2, h, shade);
    p(x - r, y - h, r * 1.16, h, face);
    if (i > 3) p(x - r, y - h, 0.53, h, edge);
  }
}

function blossom(p: Paint, x: number, y: number, color: string): void {
  p(x - 1.8, y - 1, 3.8, 3, "#902453");
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4;
    const u = x + Math.sin(a) * 1.5,
      v = y - Math.cos(a) * 1.36;
    p(u - 1, v - 0.84, 2, 1.78, color);
    p(u - 0.8, v - 0.84, 0.94, 0.52, "#fff0b8b0");
  }
  p(x - 0.88, y - 0.7, 1.8, 1.6, "#ffae42");
  p(x - 0.78, y - 0.76, 1, 0.8, "#fff9c6");
}

export function rosette(p: Paint, flower: string, sway: number, variant: number): void {
  p(-16, -1, 32, 2, "#24163642");
  p(-11, -1.5, 21, 1.8, "#17133391");
  const tilt = variant * 2;
  blade(p, -9, 11 + tilt, sway, false);
  blade(p, 2 - tilt, 15, sway, false);
  blade(p, 10, 10 - tilt, sway, false);
  blade(p, -13, 6, sway, true);
  blade(p, -3, 11 - tilt, sway, true);
  blade(p, 6, 8, sway, true);
  blade(p, 13, 5, sway, true);
  blossom(p, -7 + sway, -9 - tilt, flower);
  blossom(p, 6 + sway, -11 + tilt, flower);
  blossom(p, 1 + sway * 0.5, -6, "#ffc161");
  for (const x of [-9, -5, -2, 3, 8]) {
    p(x, -2, 3, 2, "#24214b");
    p(x, -2, 2, 0.72, "#a77992");
  }
}
