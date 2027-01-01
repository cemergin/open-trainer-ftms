import type { Paint } from "./road";
import { oval } from "./roadside-details";

const soot = "#1b1731",
  rust = "#a14945";

// Curved hoops pick up the fire above and the cool light off the bay.
function hoop(p: Paint, y: number): void {
  for (let i = -12; i < 12; i++) {
    const top = y - Math.floor(((i + 0.5) / 8) ** 2);
    p(i, top, 1, 2.5, soot);
    p(i, top, 1, 0.85, i < -6 ? "#84bab5" : i < 5 ? "#587781" : "#603952");
  }
}

function drum(p: Paint, time: number): void {
  p(-11.5, -30, 23, 28, soot);
  oval(p, 0, -2.5, 11.5, 2.5, soot);
  p(-10.5, -29, 20.8, 26, "#28324d");
  p(-10, -29, 15, 26, "#26616c");
  p(-9, -29, 3.5, 26, "#498c8b");
  p(-9, -29, 0.8, 26, "#83b9ae");
  p(8, -29, 1.8, 26, "#593650");
  p(-10, -29, 20, 5, "#26142d91");
  for (const y of [-22, -10, -3]) hoop(p, y);
  for (const x of [-8, -4, 0, 4, 8]) {
    const y = -7.5 - (x / 8) ** 2;
    p(x - 1.2, y, 2.4, 2.4, soot);
    p(x - 0.74, y + 0.4, 1.48, 1.45, "#ff592b");
    p(x - 0.48, y + 0.5, 0.96, 0.7 + 0.47 * Math.sin(time * 5 + x), "#ffce60");
  }
  for (const [x, y] of [
    [-10, -18],
    [-8, -24],
    [6, -13],
    [8, -19],
    [4, -5],
    [-6, -12],
  ] as const) {
    p(x, y, 1.7, 1, rust);
    p(x + 1, y - 0.5, 1, 0.5, "#df8d63");
  }
  // A worn yellow hazard stencil.
  for (let i = 0; i < 8; i++) {
    const w = 0.65 + i * 0.62;
    p(-w, -19 + i, 2 * w, 1, soot);
    if (i > 0 && i < 7) p(-w + 0.86, -19 + i, 2 * w - 1.72, 1, "#ffc349");
  }
  p(-0.58, -16.9, 1.16, 2.45, soot);
  p(-0.58, -13.9, 1.16, 0.8, soot);
}

// Thin translucent strokes keep the fire and sparks out of the solid shadow mask.
function flame(p: Paint, x: number, height: number, width: number, phase: number): void {
  const rise = height + Math.sin(phase) * 2.3 + Math.sin(phase * 1.61) * 1.2;
  for (let i = 0; i < rise; i++) {
    const t = i / rise;
    const center = x + 3 * t * t + Math.sin(phase - 6 * t) * t * 2.5;
    const w = width * (1 - t) ** 0.8 + 0.34;
    p(center - w, -30 - i, 2 * w, 1, "#ff4622f2");
    p(center - w * 0.78, -30 - i, w * 1.38, 1, "#ff9625f5");
    if (t < 0.74) p(center - w * 0.53, -30 - i, w * 1.06, 1, "#ffdc48f5");
    if (t < 0.39) p(center - w * 0.34, -30 - i, w * 0.68, 1, "#fff7b8f5");
  }
}

export function burnBarrel(p: Paint, time: number): void {
  const heat = Math.sin(time * 5.2) + 0.5 * Math.sin(time * 7.3);
  oval(p, 0, -2, 17, 1.9, "#ff773128");
  drum(p, time);
  oval(p, 0, -30, 12, 3, soot);
  oval(p, 0, -30, 11, 2.3, "#ff6824");
  oval(p, 0, -36, 16 + heat, 12 + heat, "#ff51241a");
  oval(p, 0, -35, 12, 9 + heat, "#ff87282e");
  flame(p, -6, 15, 4, time * 4.8);
  flame(p, 5, 18, 4.3, time * 5.2 + 1.5);
  flame(p, -1, 26, 5.5, time * 3.7 + 0.7);
  // The front lip sits in front of the flames.
  hoop(p, -29);
  p(-9, -29.4, 18, 0.9, "#ffbf65");
  p(-8, -28, 16, 2.4 + heat, "#ff572856");
  for (let i = 0; i < 9; i++) {
    const clock = time * (0.48 + i * 0.033) + i * 0.37;
    const age = clock - Math.floor(clock);
    const x = 7 * Math.sin(i * 5) + age * 5 + Math.sin(age * 7 + i) * 1.7;
    p(x, -35 - age * 28, 1.25 - age, 2 - age, i % 2 ? "#ffeb83ec" : "#ff722adb");
  }
}
